# RAG Application Deployment

This directory contains the Docker Compose configuration for deploying the RAG (Retrieval-Augmented Generation) application. The deployment includes the following services:

- Frontend (Streamlit)
- Backend (FastAPI)
- Milvus (Vector Database)
- MinIO (Object Storage)
- etcd (Metadata Storage)
- Attu (Milvus Management UI)

## Prerequisites

- Docker (version 20.10.0 or higher)
- Docker Compose (version 2.0.0 or higher)
- Git

## Directory Structure

```bash
RAG-streamlit/
├── backend/             # FastAPI service (built by the compose file)
├── frontend/            # Streamlit UI (built by the compose file)
└── deployment/
    ├── docker-compose.yml
    ├── milvus.yaml
    ├── .env-template    # copy to .env (EMBEDDING_MODEL, MinIO credentials)
    ├── README.md
    └── vols/            # created by you (see below); bind-mounted data
        ├── etcd/
        ├── minio/
        └── milvus/
```

## Deployment Steps

1. Clone the repository and navigate to the deployment directory:

```bash
git clone <repository-url>
cd deployment
```

1. Create necessary volume directories:

```bash
mkdir -p vols/{etcd,minio,milvus}
```

1. Create `deployment/.env` from `.env-template` and set `MINIO_ACCESS_KEY_ID` and `MINIO_SECRET_ACCESS_KEY`.

1. Build and start all services:
   The `EMBEDDING_MODEL` environment variable is used in both the runtime and the build environment.  In order to define it once, we will pull it from the `.env` file before we run the Docker Compose command.  This enables us define the environment varialbe once and use it throughout the system.  You can do this by exporting the environment variable:

   ```bash
   export EMBEDDING_MODEL=$(grep '^EMBEDDING_MODEL=' ../backend/src/.env | cut -d '=' -f2-) && docker compose -f docker-compose.yml up -d --build
   ```

   The `-d` flag runs the containers in detached mode (background).

## Service Verification

### Check Service Status

1. View all running containers:

```bash
docker-compose ps
```

All services should show "running" status.

1. Check service logs:

```bash
# View logs for all services
docker-compose logs

# View logs for a specific service
docker-compose logs backend
docker-compose logs frontend
docker-compose logs milvus-standalone
docker-compose logs attu
```

### Verify Individual Services

1. Backend API:

```bash
# Test the root endpoint
curl http://localhost:8000/

# Test the health endpoint
curl http://localhost:8000/health
```

Expected responses:

```json
// Root endpoint
{"message": "Hello World from RAG Backend!"}

// Health endpoint
{"status": "healthy"}
```

1. Frontend:

- Open your browser and navigate to: <http://localhost:8501>
- The Streamlit interface should load

1. Milvus:

```bash
# Check Milvus health
curl http://localhost:19530/healthz
```

1. Attu (Milvus Management UI):

- Open your browser and navigate to: <http://localhost:8088>
- You can use this interface to:
  - Monitor Milvus collections and indexes
  - View and manage data
  - Execute queries and searches
  - Monitor system performance

## Configuration

The deployment uses the following configuration files:

1. `docker-compose.yml`: Defines all services and their relationships
2. `milvus.yaml`: Contains Milvus-specific configuration
   - No SSL enabled; Milvus authorization is off by default (ports are bound to localhost only)
   - Local storage paths configured (data lives in the `./vols` bind mounts, not named volumes)
   - Basic logging settings

## Production Considerations

1. **Security**
   - Set `CORS_ORIGINS` in `backend/src/.env` to your real frontend origins
   - MinIO credentials are required env vars (`MINIO_ACCESS_KEY_ID`, `MINIO_SECRET_ACCESS_KEY` in `deployment/.env`); there are no defaults
   - Milvus (19530) and Attu (8088) publish to 127.0.0.1 only; use an SSH tunnel or reverse proxy with auth for remote access, and enable `security.authorizationEnabled` in milvus.yaml (clients then need credentials)
   - Configure proper network isolation

2. **Performance**
   - Adjust Milvus configuration based on data size
   - Configure proper resource limits in docker-compose.yml
   - Set up monitoring and alerting

3. **Backup**
   - Regular backup of Milvus data
   - Backup of MinIO storage
   - Backup of etcd data

## Support

For issues or questions:

1. Check the logs using `docker-compose logs`
2. Review the troubleshooting section
3. Check the project documentation
4. Open an issue in the repository.
