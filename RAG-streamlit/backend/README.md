# RAG Backend Service

This is the backend service for the RAG (Retrieval-Augmented Generation) application. It provides a FastAPI-based API that handles document retrieval and chat interactions.

## Features

- FastAPI-based REST API
- Integration with Milvus vector database
- Integration with Ollama for LLM inference
- Streaming chat responses
- Health check endpoint
- Configuration management
- CORS support

## Prerequisites

- Python 3.12 or higher
- Poetry for dependency management
- Docker (optional, for containerized deployment)
- Milvus vector database
- Ollama with qwen2:7b  model

## Local Development Setup

1. Install Poetry if you haven't already:

   ```bash
   curl -sSL https://install.python-poetry.org | python3 -
   ```

2. Clone the repository and navigate to the backend directory:

   ```bash
   cd RAG-streamlit/backend
   ```

3. Install dependencies:

   ```bash
   poetry install
   ```

4. Create a `.env` file in the `src` directory from the template and fill in `API_KEY`:

   ```bash
   cp src/.env-template src/.env
   ```

   [`src/.env-template`](src/.env-template) lists every variable the service
   reads; the [Environment Variables](#environment-variables) table below
   describes each one. `API_KEY` (at least 16 characters) is required and has
   no default; generate one with
   `python -c "import secrets; print(secrets.token_urlsafe(32))"` and use the
   same value in the frontend's `.env`. When running outside Docker, point
   `MILVUS_HOST` at `localhost` and `OLLAMA_HOST` at `http://localhost:11434`.

5. Run the application locally:

   ```bash
   cd src && poetry run uvicorn app:app --host 0.0.0.0 --port 8000 --reload
   ```

   The modules import each other by bare name (`from tools import ...`), so
   `src/` has to be the import root. `uvicorn src.app:app` from the project
   root fails with `ModuleNotFoundError: No module named 'tools'`. The
   Dockerfile does the same thing by copying `src/` to the image root.

The API will be available at `http://localhost:8000`.

## Docker Deployment

### Option 1: Using Docker Compose (Recommended)

1. Create a `.env` file in the `src` directory as described above.

2. Use the documentation in the project's [root README](../README.md) to deploy the system using Docker Compose.

### Option 2: Manual Docker Build

1. Build the Docker image:

   ```bash
   docker build -t rag-backend .
   ```

   The image downloads the embedding model at build time and then runs
   offline, so the build must use the same model the service is configured
   with. Pass it as a build argument if it is not the default:
   `docker build --build-arg EMBEDDING_MODEL=<model> -t rag-backend .`

2. Run the container with environment variables:

   ```bash
   docker run -d \
     --name rag-backend \
     -p 8000:8000 \
     --env-file src/.env \
     rag-backend
   ```

### Option 3: Using Docker with Environment Variables

If you prefer to pass environment variables directly:

```bash
docker run -d \
  --name rag-backend \
  -p 8000:8000 \
  -e API_KEY=change-me-to-a-long-random-value \
  -e MILVUS_HOST=localhost \
  -e MILVUS_PORT=19530 \
  -e EMBEDDING_MODEL=all-MiniLM-L6-v2 \
  -e COLLECTION_NAME=knowledge_base \
  -e TOP_K=3 \
  -e OLLAMA_HOST=http://host.docker.internal:11434 \
  -e OLLAMA_MODEL=qwen2:7b \
  -e CHUNK_SIZE=500 \
  -e CHUNK_OVERLAP=100 \
  -e MAX_TOKENS=2048 \
  -e TEMPERATURE=0.7 \
  -e LOG_LEVEL=INFO \
  -e CORS_ORIGINS=http://localhost:8501,http://localhost:3000 \
  rag-backend
```

## API Endpoints

- `GET /`: Root endpoint
- `GET /health`: Health check endpoint
- `GET /config`: Get current configuration
- `POST /chat`: Chat endpoint (non-streaming)
- `POST /chat/stream`: Streaming chat endpoint

## Environment Variables

Settings are read by `src/models.py` (`Settings`) from the process environment
or `src/.env`. [`src/.env-template`](src/.env-template) is the canonical
example. Matching is case-sensitive and unknown variables are ignored.

| Variable | Description | Default | Required |
|----------|-------------|---------|----------|
| API_KEY | Shared secret clients send in the `X-API-Key` header (min 16 chars); must match the frontend's `API_KEY` | - | Yes |
| MILVUS_HOST | Milvus service hostname | - | Yes |
| MILVUS_PORT | Milvus service port | - | Yes |
| OLLAMA_HOST | Ollama service URL | - | Yes |
| OLLAMA_MODEL | Default Ollama model | qwen2:7b | No |
| ALLOWED_MODELS | Comma-separated extra models clients may request per call (`OLLAMA_MODEL` is always allowed) | empty | No |
| EMBEDDING_MODEL | Sentence-transformers model used to embed queries. The Docker image bakes this model in at build time (build arg of the same name), so keep both in sync | sentence-transformers/all-MiniLM-L6-v2 | No |
| COLLECTION_NAME | Milvus collection searched for context; must match the pipeline's `collection.name` (`knowledge_base`, as set in the template) | document_chunks | No |
| TOP_K | Number of chunks retrieved per query | 3 | No |
| CHUNK_SIZE | Size of text chunks | 500 | No |
| CHUNK_OVERLAP | Overlap between chunks | 100 | No |
| MAX_TOKENS | Maximum tokens for output | 2048 | No |
| TEMPERATURE | Model temperature | 0.7 | No |
| LOG_LEVEL | Logging level | INFO | No |
| CORS_ORIGINS | Allowed CORS origins | <http://localhost:8501,http://localhost:3000> | No |
| LANGSMITH_TRACING | Enable LangSmith tracing (`true`/`false`). Not a `Settings` field: `tools.py` loads `.env` into the process environment so LangChain picks it up | unset (off) | No |
| LANGSMITH_ENDPOINT | LangSmith API endpoint | LangChain default | No |
| LANGSMITH_API_KEY | LangSmith API key (only needed when tracing) | - | No |
| LANGSMITH_PROJECT | LangSmith project name | LangChain default | No |

## Development

### Running Tests

```bash
poetry run pytest
```

### Linting

CI lints with [ruff](https://docs.astral.sh/ruff/) (configured in `pyproject.toml`):

```bash
poetry run ruff check .
```

## Troubleshooting

1. **Health Check Fails**
   - Ensure Milvus is running and accessible
   - Check Ollama service is running
   - Verify environment variables are set correctly

2. **CORS Issues**
   - Verify the frontend origin is included in CORS_ORIGINS
   - Check if the frontend is making requests to the correct backend URL

3. **Docker Issues**
   - Ensure Docker daemon is running
   - Check if ports are not already in use
   - Verify environment variables are properly set
