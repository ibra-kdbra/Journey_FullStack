import copy
import re
from datetime import datetime
from pathlib import Path
from unittest.mock import MagicMock, patch

import numpy as np
import pytest  # type: ignore
import yaml
from pymilvus import DataType

from pipeline import (
    Config,
    ConfigError,
    MarkdownProcessor,
    MilvusConnector,
    ModelError,
    load_config,
    process_documents,
)

PIPELINES_DIR = Path(__file__).resolve().parent.parent

# Test data. markdown_folder is a placeholder: Config validates that the folder
# exists, so tests build their config with a real tmp_path via make_config_dict().
SAMPLE_CONFIG = {
    'embedding_model': 'all-MiniLM-L6-v2',
    'keyword_model': 'all-MiniLM-L6-v2',
    'chunk_size': 500,
    'chunk_overlap': 100,
    'markdown_folder': '../docs',
    'milvus': {
        'host': 'localhost',
        'port': 19530
    },
    'collection': {
        'name': 'test_collection',
        'schema': {
            'fields': [
                {
                    'name': 'id',
                    'data_type': 'INT64',
                    'description': 'Primary key',
                    'is_primary': True,
                    'auto_id': True
                },
                {
                    'name': 'embedding',
                    'data_type': 'FLOAT_VECTOR',
                    'description': 'Document embedding',
                    'dim': 384
                },
                {
                    'name': 'content',
                    'data_type': 'VARCHAR',
                    'description': 'Document content',
                    'max_length': 65535
                },
                {
                    'name': 'metadata',
                    'data_type': 'JSON',
                    'description': 'Document metadata'
                },
                {
                    'name': 'keywords',
                    'data_type': 'ARRAY',
                    'description': 'Document keywords',
                    'element_type': 'VARCHAR'
                },
                {
                    'name': 'created_at',
                    'data_type': 'VARCHAR',
                    'description': 'Creation timestamp'
                }
            ]
        }
    }
}

def make_config_dict(markdown_folder, **overrides):
    """SAMPLE_CONFIG pointing at a real folder, so no test depends on the cwd."""
    cfg = copy.deepcopy(SAMPLE_CONFIG)
    cfg['markdown_folder'] = str(markdown_folder)
    cfg.update(overrides)
    return cfg


@pytest.fixture
def docs_dir(tmp_path):
    """An empty documents folder private to the test."""
    folder = tmp_path / "docs"
    folder.mkdir()
    return folder


@pytest.fixture
def config_dict(docs_dir):
    return make_config_dict(docs_dir)


@pytest.fixture
def config(config_dict):
    """Create a test configuration."""
    return Config.from_dict(config_dict)

@pytest.fixture
def mock_milvus():
    """Mock Milvus connections and collections."""
    with patch('pipeline.connections') as mock_conn, \
         patch('pipeline.Collection') as mock_collection, \
         patch('pipeline.utility') as mock_utility:
        mock_utility.has_collection.return_value = False
        mock_collection.return_value = MagicMock()
        yield mock_conn, mock_collection, mock_utility

@pytest.fixture
def mock_models():
    """Mock sentence transformers and keybert models."""
    with patch('pipeline.SentenceTransformer') as mock_st, \
         patch('pipeline.KeyBERT') as mock_kb:
        # Create a mock for the SentenceTransformer instance
        mock_st_instance = MagicMock()
        # One distinct 384-d vector per input chunk: [0.1]*384, [0.2]*384, ...
        mock_st_instance.encode.side_effect = lambda chunks: np.array(
            [[0.1 * (i + 1)] * 384 for i in range(len(chunks))]
        )
        mock_st.return_value = mock_st_instance
        
        # Create a mock for the KeyBERT instance
        mock_kb_instance = MagicMock()
        mock_kb_instance.extract_keywords.return_value = [('test', 0.5)]
        mock_kb.return_value = mock_kb_instance
        
        yield mock_st, mock_kb

def test_config_validation(config_dict):
    """Test configuration validation."""
    # Test missing required field
    invalid_config = config_dict.copy()
    del invalid_config['embedding_model']
    with pytest.raises(ConfigError, match="Missing required field"):
        Config.from_dict(invalid_config)

    # Test invalid chunk size
    invalid_config = config_dict.copy()
    invalid_config['chunk_size'] = -1
    with pytest.raises(ConfigError, match="chunk_size must be a positive integer"):
        Config.from_dict(invalid_config)

    # Test invalid chunk overlap
    invalid_config = config_dict.copy()
    invalid_config['chunk_overlap'] = -1
    with pytest.raises(ConfigError, match="chunk_overlap must be a non-negative integer"):
        Config.from_dict(invalid_config)

    # Test a markdown folder that does not exist
    invalid_config = {**config_dict, 'markdown_folder': str(Path(config_dict['markdown_folder']) / "missing")}
    with pytest.raises(ConfigError, match="markdown_folder does not exist"):
        Config.from_dict(invalid_config)

def test_milvus_connector_initialization(config, mock_milvus, mock_models):
    """Test MilvusConnector initialization."""
    connector = MilvusConnector(config)
    assert connector.config == config
    mock_milvus[0].connect.assert_called_once_with(
        "default", host=config.milvus_host, port=config.milvus_port
    )

def test_milvus_connector_collection_creation(config, mock_milvus, mock_models):
    """Test collection creation in MilvusConnector."""
    connector = MilvusConnector(config)
    connector.ensure_collection_exists()
    mock_milvus[1].assert_called_once()
    kwargs = mock_milvus[1].call_args.kwargs
    assert kwargs["name"] == "test_collection"
    fields = {f.name: f for f in kwargs["schema"].fields}
    assert list(fields) == ["id", "embedding", "content", "metadata", "keywords", "created_at"]
    assert fields["id"].is_primary and fields["id"].auto_id
    assert fields["embedding"].dtype == DataType.FLOAT_VECTOR
    assert fields["embedding"].params["dim"] == 384
    assert fields["content"].dtype == DataType.VARCHAR
    assert fields["keywords"].dtype == DataType.ARRAY
    assert fields["keywords"].element_type == DataType.VARCHAR

    # The embedding field is indexed with the documented index parameters.
    collection = mock_milvus[1].return_value
    collection.create_index.assert_called_once_with(
        field_name="embedding",
        index_params={
            "index_type": "IVF_FLAT",
            "metric_type": "COSINE",
            "params": {"nlist": 128},
        },
    )
    mock_milvus[2].drop_collection.assert_not_called()

def test_milvus_connector_data_insertion(config, mock_milvus, mock_models):
    """Test data insertion in MilvusConnector."""
    connector = MilvusConnector(config)
    chunks = ["Test chunk 1", "Test chunk 2"]
    metadata_list = [{"source": "test1"}, {"source": "test2"}]
    
    connector.insert_data(chunks, metadata_list)
    
    # Verify model calls
    mock_models[0].return_value.encode.assert_called_once_with(chunks)
    assert mock_models[1].return_value.extract_keywords.call_count == len(chunks)
    
    # Verify collection operations
    collection = mock_milvus[1].return_value
    collection.insert.assert_called_once()
    collection.flush.assert_called_once()

def test_load_config(tmp_path, config_dict):
    """Test configuration loading."""
    config_file = tmp_path / "test_config.yaml"
    config_file.write_text(yaml.dump(config_dict))

    config = load_config(str(config_file))
    assert config.embedding_model == config_dict['embedding_model']
    assert config.chunk_size == config_dict['chunk_size']
    assert config.markdown_folder == config_dict['markdown_folder']
    assert config.milvus_port == "19530"
    assert config.collection_name == "test_collection"


@pytest.fixture(autouse=True)
def _no_ambient_pipeline_env(monkeypatch):
    """A developer's own MILVUS_HOST/MILVUS_PORT/CONFIG_PATH must not leak into the tests."""
    for name in ("MILVUS_HOST", "MILVUS_PORT", "CONFIG_PATH"):
        monkeypatch.delenv(name, raising=False)


def test_milvus_host_and_port_can_be_overridden_by_environment(tmp_path, config_dict, monkeypatch):
    config_file = tmp_path / "c.yaml"
    config_file.write_text(yaml.dump(config_dict))
    monkeypatch.setenv("MILVUS_HOST", "milvus-standalone")
    monkeypatch.setenv("MILVUS_PORT", "29530")

    config = load_config(str(config_file))

    assert (config.milvus_host, config.milvus_port) == ("milvus-standalone", "29530")


def test_empty_milvus_environment_variables_are_ignored(tmp_path, config_dict, monkeypatch):
    config_file = tmp_path / "c.yaml"
    config_file.write_text(yaml.dump(config_dict))
    monkeypatch.setenv("MILVUS_HOST", "")
    monkeypatch.setenv("MILVUS_PORT", "")

    config = load_config(str(config_file))

    assert (config.milvus_host, config.milvus_port) == (config_dict['milvus']['host'], "19530")


def test_config_path_comes_from_argument_then_environment_then_default(
    tmp_path, config_dict, monkeypatch
):
    env_cfg = {**config_dict, 'collection': {**config_dict['collection'], 'name': 'from_env'}}
    arg_cfg = {**config_dict, 'collection': {**config_dict['collection'], 'name': 'from_arg'}}
    (tmp_path / "env.yaml").write_text(yaml.dump(env_cfg))
    (tmp_path / "arg.yaml").write_text(yaml.dump(arg_cfg))
    monkeypatch.setenv("CONFIG_PATH", str(tmp_path / "env.yaml"))

    assert load_config().collection_name == "from_env"
    assert load_config(str(tmp_path / "arg.yaml")).collection_name == "from_arg"

    monkeypatch.delenv("CONFIG_PATH")
    with pytest.raises(ConfigError):  # default config.yaml is not in tmp cwd
        monkeypatch.chdir(tmp_path)
        load_config()


def test_main_passes_the_config_flag_to_load_config(config):
    with patch("pipeline.load_config", return_value=config) as lc, \
         patch("pipeline.MilvusConnector"), \
         patch("pipeline.connections"), \
         patch("pipeline.process_documents"):
        pipeline_module.main(["--config", "/etc/rag/config.yaml"])
    lc.assert_called_once_with("/etc/rag/config.yaml")


def test_load_config_reports_missing_file(tmp_path):
    with pytest.raises(ConfigError, match="Failed to load config file"):
        load_config(str(tmp_path / "nope.yaml"))


def _readme_config_yaml() -> str:
    """The first ```yaml block under '## Configuration' in README.md."""
    readme = (PIPELINES_DIR / "README.md").read_text(encoding="utf-8")
    section = readme.split("## Configuration", 1)[1]
    match = re.search(r"```yaml\n(.*?)```", section, re.DOTALL)
    assert match, "README.md has no yaml block under '## Configuration'"
    return match.group(1)


def test_readme_example_config_loads_unchanged(tmp_path, monkeypatch, mock_milvus, mock_models):
    """The documented config must be accepted by the pipeline's own parser.

    It used to say data_type "String"/"Array", which getattr(DataType, ...)
    rejects. The README tells the reader to run from pipelines/, so the test
    does the same: markdown_folder "../docs" is relative to the cwd.
    """
    config_file = tmp_path / "readme_config.yaml"
    config_file.write_text(_readme_config_yaml())
    monkeypatch.chdir(PIPELINES_DIR)

    cfg = load_config(str(config_file))

    # Every field builds a real Milvus FieldSchema, which is where "String" failed.
    schema = MilvusConnector(cfg)._create_collection_schema()
    assert [f.name for f in schema.fields] == [
        "id", "embedding", "content", "metadata", "keywords", "created_at"
    ]
    assert cfg.metric_type == "COSINE"


def test_readme_example_matches_shipped_config_yaml():
    assert yaml.safe_load(_readme_config_yaml()) == yaml.safe_load(
        (PIPELINES_DIR / "config.yaml").read_text(encoding="utf-8")
    )


def test_shipped_config_yaml_loads_from_pipelines_dir(monkeypatch, mock_milvus, mock_models):
    monkeypatch.chdir(PIPELINES_DIR)
    cfg = load_config()
    MilvusConnector(cfg)._create_collection_schema()
    assert Path(cfg.markdown_folder).is_dir()


def test_readme_config_with_old_type_names_is_rejected(config_dict, mock_milvus, mock_models):
    """Documents why the README must use upper-case DataType names."""
    bad = copy.deepcopy(config_dict)
    bad['collection']['schema']['fields'][2]['data_type'] = 'String'
    connector = MilvusConnector(Config.from_dict(bad))
    with pytest.raises(ConfigError, match="Invalid field schema"):
        connector._create_collection_schema()

def _inserted_entities(mock_milvus):
    """All entities passed to collection.insert, in call order."""
    collection = mock_milvus[1].return_value
    return [e for call in collection.insert.call_args_list for e in call.args[0]]


def test_process_documents(config, mock_milvus, mock_models, docs_dir):
    """Test document processing pipeline and what actually gets inserted."""
    test_files = [
        ("doc1.md", "Test document 1"),
        ("doc2.md", "Test document 2")
    ]
    for filename, content in test_files:
        (docs_dir / filename).write_text(f"---\ntitle: {filename}\n---\n\n{content}")

    connector = MilvusConnector(config)
    process_documents(config, connector)

    collection = mock_milvus[1].return_value
    # Each document is processed and inserted separately
    assert collection.insert.call_count == len(test_files)
    assert collection.flush.call_count == len(test_files)

    entities = sorted(_inserted_entities(mock_milvus), key=lambda e: e["content"])
    assert [e["content"] for e in entities] == ["Test document 1", "Test document 2"]
    for entity, (filename, _) in zip(entities, test_files):
        # exactly the non-auto fields of the schema
        assert set(entity) == {"embedding", "content", "metadata", "keywords", "created_at"}
        assert entity["metadata"] == {"source": str(docs_dir / filename), "headers": {}}
        assert len(entity["embedding"]) == 384
        assert entity["keywords"] == ["test"]  # from the mocked KeyBERT
        datetime.fromisoformat(entity["created_at"])
    # front matter is metadata, not embedded text
    assert not any("title:" in e["content"] for e in entities)


def test_inserted_rows_pair_each_chunk_with_its_own_embedding_and_headers(
    config, mock_milvus, mock_models, docs_dir
):
    (docs_dir / "guide.md").write_text("# Intro\n\nfirst body\n\n## Setup\n\nsecond body\n")

    process_documents(config, MilvusConnector(config))

    entities = _inserted_entities(mock_milvus)
    assert [e["content"] for e in entities] == ["first body", "second body"]
    assert [e["metadata"]["headers"] for e in entities] == [{"1": "Intro"}, {"1": "Intro", "2": "Setup"}]
    # encode() was given both chunks at once; row i is the vector for chunk i
    assert entities[0]["embedding"][0] == pytest.approx(0.1)
    assert entities[1]["embedding"][0] == pytest.approx(0.2)
    source = str(docs_dir / "guide.md")
    assert all(e["metadata"]["source"] == source for e in entities)
    mock_models[0].return_value.encode.assert_called_once_with(["first body", "second body"])


def test_process_documents_finds_nested_markdown_only(config, mock_milvus, mock_models, docs_dir):
    (docs_dir / "sub").mkdir()
    (docs_dir / "sub" / "deep.md").write_text("deep text")
    (docs_dir / "notes.txt").write_text("not markdown")

    process_documents(config, MilvusConnector(config))

    assert [e["content"] for e in _inserted_entities(mock_milvus)] == ["deep text"]


def test_process_documents_with_no_markdown_inserts_nothing(config, mock_milvus, mock_models):
    process_documents(config, MilvusConnector(config))
    collection = mock_milvus[1].return_value
    collection.insert.assert_not_called()
    collection.flush.assert_not_called()


def test_chunk_size_and_overlap_from_config_reach_inserted_rows(
    config_dict, mock_milvus, mock_models, docs_dir
):
    (docs_dir / "long.md").write_text(" ".join(f"word{i:03d}" for i in range(120)) + "\n")
    cfg = Config.from_dict({**config_dict, 'chunk_size': 100, 'chunk_overlap': 30})

    process_documents(cfg, MilvusConnector(cfg))

    contents = [e["content"] for e in _inserted_entities(mock_milvus)]
    assert len(contents) > 3
    assert all(len(c) <= 100 for c in contents)
    for prev, nxt in zip(contents, contents[1:]):
        assert 0 < _overlap(prev, nxt) <= 30
    # nothing is lost: every word survives chunking
    assert {f"word{i:03d}" for i in range(120)} <= set(" ".join(contents).split())


def test_zero_overlap_produces_disjoint_chunks(tmp_path):
    doc = tmp_path / "long.md"
    doc.write_text(" ".join(f"word{i:03d}" for i in range(120)) + "\n")

    chunks = MarkdownProcessor(chunk_size=100, chunk_overlap=0).process_markdown(str(doc))

    assert len(chunks) > 3
    for prev, nxt in zip(chunks, chunks[1:]):
        assert _overlap(prev["content"], nxt["content"]) == 0

def test_error_handling(config_dict):
    """Test error handling in various components."""
    # Test ConfigError
    with pytest.raises(ConfigError):
        Config.from_dict({})

    # Test MilvusError
    with patch('pipeline.connections') as mock_conn:
        mock_conn.connect.side_effect = Exception("Connection failed")
        with pytest.raises(ModelError):
            MilvusConnector(Config.from_dict(config_dict))

    # Test ModelError
    with patch('pipeline.SentenceTransformer') as mock_st:
        mock_st.side_effect = Exception("Model loading failed")
        with pytest.raises(ModelError):
            MilvusConnector(Config.from_dict(config_dict))


def test_process_markdown_strips_front_matter(tmp_path):
    """Front matter is metadata, not prose, so it must not reach the embeddings.

    process_markdown used to read the file raw, which left "---",
    "title: ..." and "author: ..." in the chunk text that gets embedded and
    inserted into Milvus. test_process_documents could not see this: it only
    counts insert and flush calls, never looking at what was inserted.
    """
    doc = tmp_path / "doc.md"
    doc.write_text(
        "---\n"
        "title: Test Document\n"
        "author: Test Author\n"
        "---\n"
        "\n"
        "# Heading\n"
        "\n"
        "The only body text.\n"
    )

    processor = MarkdownProcessor(chunk_size=500, chunk_overlap=100)
    chunks = processor.process_markdown(str(doc))

    assert chunks, "expected at least one chunk"
    body = "\n".join(chunk["content"] for chunk in chunks)
    assert "The only body text." in body
    assert "title: Test Document" not in body
    assert "author: Test Author" not in body
    assert "---" not in body

    # The heading is lifted out of the body into the chunk's header hierarchy.
    assert chunks[0]["metadata"]["headers"] == {"1": "Heading"}
    assert chunks[0]["metadata"]["source"] == str(doc)


def _overlap(a: str, b: str) -> int:
    """Length of the longest suffix of a that is also a prefix of b."""
    return max((k for k in range(1, min(len(a), len(b)) + 1) if b.startswith(a[-k:])), default=0)


def test_long_single_line_respects_chunk_size_and_overlap(tmp_path):
    """A 5000-char line used to become one oversized chunk with no overlap."""
    doc = tmp_path / "long.md"
    doc.write_text("# Title\n\n" + " ".join(f"word{i:04d}" for i in range(556)) + "\n")  # ~5000 chars, one line

    chunks = MarkdownProcessor(chunk_size=500, chunk_overlap=100).process_markdown(str(doc))

    assert len(chunks) > 1
    assert all(len(c["content"]) <= 500 for c in chunks)
    for prev, nxt in zip(chunks, chunks[1:]):
        assert 0 < _overlap(prev["content"], nxt["content"]) <= 100
        assert _overlap(prev["content"], nxt["content"]) >= 80
    assert all(c["metadata"]["headers"] == {"1": "Title"} for c in chunks)


def test_sections_keep_their_own_headers(tmp_path):
    doc = tmp_path / "sections.md"
    doc.write_text("# A\n\nfirst body\n\n## B\n\nsecond body\n")

    chunks = MarkdownProcessor(chunk_size=500, chunk_overlap=100).process_markdown(str(doc))

    assert [(c["content"], c["metadata"]["headers"]) for c in chunks] == [
        ("first body", {"1": "A"}),
        ("second body", {"1": "A", "2": "B"}),
    ]


def test_index_metric_matches_backend_search(config, mock_milvus, mock_models):
    """The index metric must equal the one the backend searches with (COSINE).

    Milvus rejects a search whose metric differs from the index metric.
    """
    connector = MilvusConnector(config)
    connector.ensure_collection_exists()

    collection = mock_milvus[1].return_value
    collection.create_index.assert_called_once()
    kwargs = collection.create_index.call_args.kwargs
    assert kwargs["field_name"] == "embedding"
    assert kwargs["index_params"]["metric_type"] == "COSINE"


def test_metric_type_is_configurable(config_dict):
    cfg = Config.from_dict({**config_dict, 'metric_type': 'IP'})
    assert cfg.metric_type == 'IP'
    assert Config.from_dict(config_dict).metric_type == 'COSINE'


# --- idempotency, schema handling and failure reporting -----------------

import pipeline as pipeline_module  # noqa: E402
from pipeline import IngestionError, SchemaMismatchError  # noqa: E402


def _existing_collection(mock_milvus, schema):
    _, mock_collection, mock_utility = mock_milvus
    mock_utility.has_collection.return_value = True
    mock_collection.return_value.schema = schema
    return mock_collection, mock_utility


def test_schema_match_ignores_description_and_order(config, mock_milvus, mock_models):
    connector = MilvusConnector(config)
    schema = connector._create_collection_schema()
    # Same fields, different order and collection/field descriptions.
    reordered = pipeline_module.CollectionSchema(
        fields=list(reversed(schema.fields)), description="something else entirely"
    )
    _, mock_utility = _existing_collection(mock_milvus, reordered)
    connector.ensure_collection_exists()
    mock_utility.drop_collection.assert_not_called()


def test_existing_matching_collection_is_left_alone(config, mock_milvus, mock_models):
    connector = MilvusConnector(config)
    mock_collection, mock_utility = _existing_collection(
        mock_milvus, connector._create_collection_schema()
    )

    connector.ensure_collection_exists()

    # Opened by name only (no schema => not created), not dropped, not re-indexed.
    mock_collection.assert_called_once_with(name=config.collection_name)
    mock_utility.drop_collection.assert_not_called()
    mock_collection.return_value.create_index.assert_not_called()


def test_schema_mismatch_without_recreate_raises_and_drops_nothing(config, mock_milvus, mock_models):
    connector = MilvusConnector(config)
    wrong = connector._create_collection_schema()
    next(f for f in wrong.fields if f.name == "embedding").params["dim"] = 768
    _, mock_utility = _existing_collection(mock_milvus, wrong)
    with pytest.raises(SchemaMismatchError, match="--recreate"):
        connector.ensure_collection_exists()
    mock_utility.drop_collection.assert_not_called()


def test_schema_mismatch_with_recreate_drops_and_rebuilds(config, mock_milvus, mock_models):
    connector = MilvusConnector(config)
    wrong = connector._create_collection_schema()
    next(f for f in wrong.fields if f.name == "embedding").params["dim"] = 768
    mock_collection, mock_utility = _existing_collection(mock_milvus, wrong)
    connector.ensure_collection_exists(recreate=True)
    mock_utility.drop_collection.assert_called_once_with(config.collection_name)
    rebuilt = [c for c in mock_collection.call_args_list if "schema" in c.kwargs]
    assert len(rebuilt) == 1 and rebuilt[0].kwargs["name"] == config.collection_name
    mock_collection.return_value.create_index.assert_called_once()
    assert (
        mock_collection.return_value.create_index.call_args.kwargs["index_params"]["metric_type"]
        == "COSINE"
    )


def test_missing_field_is_a_mismatch(config, mock_milvus, mock_models):
    connector = MilvusConnector(config)
    full = connector._create_collection_schema()
    partial = pipeline_module.CollectionSchema(fields=full.fields[:-1])
    _, mock_utility = _existing_collection(mock_milvus, partial)
    with pytest.raises(SchemaMismatchError, match="created_at"):
        connector.ensure_collection_exists()
    mock_utility.drop_collection.assert_not_called()


def test_insert_replaces_existing_chunks_of_source(config, mock_milvus, mock_models):
    connector = MilvusConnector(config)
    connector.insert_data(
        ["a", "b"], [{"source": "x.md"}, {"source": "x.md"}], replace_source="x.md"
    )
    collection = mock_milvus[1].return_value
    collection.delete.assert_called_once_with('metadata["source"] == "x.md"')
    # delete happens before insert, so a re-run cannot leave duplicates
    names = [c[0] for c in collection.method_calls if c[0] in ("delete", "insert")]
    assert names == ["delete", "insert"]


def test_running_twice_deletes_each_source_each_time(config, mock_milvus, mock_models, tmp_path):
    (tmp_path / "d.md").write_text("some text")
    config.markdown_folder = str(tmp_path)
    connector = MilvusConnector(config)
    mock_models[0].return_value.encode.return_value = np.array([[0.1] * 384])
    process_documents(config, connector)
    process_documents(config, connector)
    collection = mock_milvus[1].return_value
    assert collection.delete.call_count == 2
    expected = f'metadata["source"] == "{tmp_path / "d.md"}"'
    assert all(c.args == (expected,) for c in collection.delete.call_args_list)


def test_failed_file_raises_ingestion_error_after_trying_all(config, mock_milvus, mock_models, tmp_path):
    (tmp_path / "bad.md").write_text("bad")
    (tmp_path / "good.md").write_text("good")
    config.markdown_folder = str(tmp_path)
    connector = MilvusConnector(config)
    mock_models[0].return_value.encode.return_value = np.array([[0.1] * 384])
    real = connector.insert_data

    def flaky(chunks, metadata, replace_source=None):
        if replace_source.endswith("bad.md"):
            raise ModelError("boom")
        return real(chunks, metadata, replace_source=replace_source)

    connector.insert_data = flaky
    with pytest.raises(IngestionError, match="bad.md"):
        process_documents(config, connector)
    assert mock_milvus[1].return_value.insert.call_count == 1  # good.md still ingested


def test_main_exits_nonzero_when_a_file_fails(config):
    with patch("pipeline.load_config", return_value=config), \
         patch("pipeline.MilvusConnector"), \
         patch("pipeline.connections"), \
         patch("pipeline.process_documents", side_effect=IngestionError("1 file(s) failed")):
        with pytest.raises(SystemExit) as exc:
            pipeline_module.main([])
    assert exc.value.code == 1


def test_main_exits_nonzero_on_schema_mismatch_and_passes_recreate(config):
    with patch("pipeline.load_config", return_value=config), \
         patch("pipeline.MilvusConnector"), \
         patch("pipeline.connections"), \
         patch("pipeline.process_documents", side_effect=SchemaMismatchError("nope")) as pd:
        with pytest.raises(SystemExit) as exc:
            pipeline_module.main([])
        assert exc.value.code == 1
        assert pd.call_args.kwargs["recreate"] is False
        with pytest.raises(SystemExit):
            pipeline_module.main(["--recreate"])
        assert pd.call_args.kwargs["recreate"] is True


def test_main_succeeds_with_exit_zero(config):
    with patch("pipeline.load_config", return_value=config), \
         patch("pipeline.MilvusConnector"), \
         patch("pipeline.connections"), \
         patch("pipeline.process_documents"):
        assert pipeline_module.main([]) is None
