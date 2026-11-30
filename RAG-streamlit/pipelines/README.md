# RAG Pipeline

This pipeline processes markdown documents and uploads them to Milvus for use in a RAG (Retrieval-Augmented Generation) application. It handles document chunking, embedding generation, and keyword extraction.

## Features

- Processes markdown files with frontmatter
- Generates embeddings using sentence-transformers
- Extracts keywords using KeyBERT
- Chunks documents using `langchain-text-splitters`' RecursiveCharacterTextSplitter
- Uploads processed data to Milvus with proper schema validation
- Comprehensive error handling and logging
- Configuration validation

## Prerequisites

- Python 3.9 or higher (CI runs 3.12)
- Poetry for dependency management
- Docker and Docker Compose (for running services)
- Access to the deployment services (Milvus, etc.)

## Installation

1. Clone the repository and navigate to the pipelines directory:

```bash
cd pipelines
```

1. Install dependencies using Poetry:

```bash
poetry install
```

## Configuration

The pipeline is configured using a `config.yaml` file in this directory. This is the
shipped configuration (a test checks that it loads unchanged):

```yaml
embedding_model: "all-MiniLM-L6-v2"
keyword_model: "all-MiniLM-L6-v2"
chunk_size: 500
chunk_overlap: 100
# Milvus index metric; the backend must search with the same one (COSINE).
metric_type: "COSINE"
markdown_folder: "../docs"
milvus:
  host: "localhost"
  port: "19530"
collection: 
  name: "knowledge_base"
  schema:
    fields:
      - name: "id"
        data_type: "INT64"
        description: "Primary key"
        is_primary: true
        auto_id: true
      - name: "embedding"
        data_type: "FLOAT_VECTOR"
        description: "Document embedding"
        dim: 384  # Dimension for all-MiniLM-L6-v2
      - name: "content"
        data_type: "VARCHAR"
        description: "Document content"
        max_length: 65535
      - name: "metadata"
        data_type: "JSON"
        description: "Document metadata"
      - name: "keywords"
        data_type: "ARRAY"
        description: "Document keywords"
        element_type: "VARCHAR"
        max_capacity: 100
        max_length: 65535
      - name: "created_at"
        data_type: "VARCHAR"
        description: "Creation timestamp"
```

Notes:

- `data_type` and `element_type` are pymilvus `DataType` member names and must be
  upper-case (`VARCHAR`, `ARRAY`, `FLOAT_VECTOR`, ...); `"String"` or `"Array"` are rejected.
- `markdown_folder` is resolved relative to the current working directory, not to
  `config.yaml`. The default `../docs` therefore only works when the pipeline is
  run from the `pipelines/` directory (`config.yaml` itself is also read from the
  current directory).
- `config.yaml` is read from the current directory unless you pass
  `--config <path>` or set `CONFIG_PATH` (the flag wins).
- `MILVUS_HOST` and `MILVUS_PORT`, when set and non-empty, override
  `milvus.host` and `milvus.port` from the file, e.g. inside the Compose network
  where Milvus is `milvus-standalone`:
  `MILVUS_HOST=milvus-standalone python pipeline.py`.

## Running the Pipeline

### Manual Execution

Run every command below from the `pipelines/` directory.

1. Ensure the deployment services are running:

```bash
cd ../deployment
docker-compose up -d milvus-standalone
```

1. Activate the Poetry environment:

```bash
cd ../pipelines
poetry shell
```

1. Run the pipeline:

```bash
python pipeline.py
```

Re-running is safe: each file's previously ingested chunks are replaced rather
than duplicated. If the existing collection's schema differs from
`config.yaml`, the run fails and nothing is dropped; pass `--recreate` to drop
and rebuild the collection (this deletes all ingested data). The exit code is
non-zero if any file failed to ingest.

### Running as a Cron Job

1. Create a shell script (e.g., `run_pipeline.sh`):

```bash
#!/bin/bash
cd /path/to/pipelines
poetry run python pipeline.py >> /path/to/pipeline.log 2>&1
```

1. Make the script executable:

```bash
chmod +x run_pipeline.sh
```

1. Add a cron job (e.g., to run daily at 2 AM):

```bash
0 2 * * * /path/to/run_pipeline.sh
```

## Error Handling

The pipeline includes comprehensive error handling for common scenarios:

- Configuration validation errors
- Model loading failures
- Milvus connection issues
- File processing errors
- Data insertion failures

All errors are logged with appropriate context and severity levels.

## Development

### Running Tests

The project includes a comprehensive test suite. To run the tests:

```bash
# Run all tests
poetry run pytest

# Run tests with verbose output
poetry run pytest -v

# Run specific test file
poetry run pytest tests/test_pipeline.py

# Run tests with coverage report
poetry run pytest --cov=pipeline tests/
```

### Test Structure

- `tests/test_pipeline.py`: Contains all unit tests for the pipeline components
- Tests cover:
  - Configuration validation
  - Milvus connector functionality
  - Markdown processing
  - Error handling
  - Data insertion
  - Document processing pipeline

### Test Dependencies

The following test dependencies are included:

- pytest: Testing framework
- pytest-cov: Coverage reporting
- pytest-mock: Mocking utilities

### Writing Tests

When adding new tests:

1. Place test files in the `tests/` directory
2. Use pytest fixtures for common setup
3. Mock external dependencies (Milvus, models)
4. Include both positive and negative test cases
5. Clean up test resources after each test
