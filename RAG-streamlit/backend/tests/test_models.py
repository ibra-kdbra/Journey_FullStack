"""models.py is just settings and the factory, and importing it needs no environment.

tools.py used to build a ContextRetriever at module scope, which downloads a
SentenceTransformer model and opens a Milvus connection. Importing it therefore
needed both. It is lazy now, and test_tools_import_builds_nothing fails if that
regresses.
"""

import subprocess
import sys
from pathlib import Path

import pytest
from pydantic import ValidationError

SRC = Path(__file__).resolve().parent.parent / "src"
ENV = {
    "MILVUS_HOST": "milvus",
    "MILVUS_PORT": "19530",
    "OLLAMA_HOST": "http://ollama:11434",
    "API_KEY": "k" * 16,
}


def test_models_module_imports():
    import models

    assert hasattr(models, "OllamaModelFactory")


def test_importing_models_needs_no_env_vars():
    code = f"import sys; sys.path.insert(0, {str(SRC)!r}); import models; print(models.OllamaModelFactory.__name__)"
    result = subprocess.run(
        [sys.executable, "-c", code], capture_output=True, text=True, env={"PATH": ""}, cwd="/"
    )
    assert result.returncode == 0, result.stderr
    assert result.stdout.strip() == "OllamaModelFactory"


def test_models_has_no_dead_handler_layer():
    import models

    for name in ("ToolHandler", "ModelManager", "get_model", "handle_tool_call", "_model_manager"):
        assert not hasattr(models, name), name


def test_settings_require_milvus_ollama_and_api_key(monkeypatch):
    import models

    for key in ENV:
        monkeypatch.delenv(key, raising=False)
    with pytest.raises(ValidationError) as exc:
        models.Settings(_env_file=None)
    missing = {e["loc"][0] for e in exc.value.errors()}
    assert missing == set(ENV)


def test_settings_defaults_and_allowed_lists():
    import models

    s = models.Settings(_env_file=None, **ENV, ALLOWED_MODELS="a:1b, b:2b ,qwen2:7b", CORS_ORIGINS="http://x, http://y")
    assert s.MILVUS_PORT == 19530
    assert s.TOP_K == 3 and s.COLLECTION_NAME == "document_chunks"
    assert s.allowed_models == ["qwen2:7b", "a:1b", "b:2b"]
    assert s.allowed_origins == ["http://x", "http://y"]


def test_factory_builds_chat_ollama_from_injected_settings():
    import models

    s = models.Settings(_env_file=None, **ENV, TEMPERATURE=0.2, MAX_TOKENS=64)
    chat = models.OllamaModelFactory(s).create_model(model_name=" llama3:8b ", format=None, verbose=False)
    assert chat.model == "llama3:8b"
    assert chat.base_url == "http://ollama:11434"
    assert chat.temperature == 0.2
    assert chat.num_predict == 64
    assert chat.format is None


def test_factory_defaults_to_settings_model():
    import models

    s = models.Settings(_env_file=None, **ENV, OLLAMA_MODEL="mistral:7b")
    assert models.OllamaModelFactory(s).create_model().model == "mistral:7b"


def test_tools_use_the_same_settings_object(monkeypatch):
    import models
    import tools

    s = models.Settings(_env_file=None, **{**ENV, "MILVUS_HOST": "from-settings"})
    monkeypatch.setattr(tools, "get_settings", lambda: s)
    calls = {}
    monkeypatch.setattr(tools.connections, "connect", lambda **kw: calls.update(kw))
    monkeypatch.setattr(tools.utility, "list_collections", lambda **kw: [])
    tools.check_milvus()
    assert calls["host"] == "from-settings"
    assert tools.MilvusService().host == "from-settings"


def test_tools_import_builds_nothing():
    import tools

    assert tools._context_retriever is None, (
        "importing tools constructed the retriever; it downloads a model and "
        "connects to Milvus, so it must stay lazy"
    )
    assert hasattr(tools, "retrieve_context")
