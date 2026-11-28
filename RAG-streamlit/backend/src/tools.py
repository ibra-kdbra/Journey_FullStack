import logging
from typing import Any

from dotenv import load_dotenv
from langchain_core.documents import Document
from langchain_core.tools import tool
from pymilvus import Collection, connections, utility
from sentence_transformers import SentenceTransformer

from models import get_settings

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Export .env into the process environment so LANGSMITH_* and friends reach
# langchain. All of this service's own configuration comes from models.Settings.
load_dotenv()

RETRIEVAL_ERROR_PREFIX = "ERROR:"

class EmbeddingService:
    """Service for handling text embeddings."""
    
    def __init__(self, model_name: str | None = None):
        """Initialize the embedding service.
        
        Args:
            model_name: Name of the embedding model; defaults to settings.EMBEDDING_MODEL
        """
        self.model_name = model_name or get_settings().EMBEDDING_MODEL
        self.model = None
        self._initialize_embeddings()
    
    def _initialize_embeddings(self) -> None:
        """Initialize the embedding model."""
        try:
            self.model = SentenceTransformer(self.model_name)
            logger.info(f"Initialized embedding model: {self.model_name}")
        except Exception as e:
            logger.error(f"Failed to initialize embedding model: {str(e)}")
            raise
    
    def get_embeddings(self, texts: list[str]) -> list[list[float]]:
        """Get embeddings for a list of texts.
        
        Args:
            texts: List of texts to embed
            
        Returns:
            List of embeddings
        """
        if not self.model:
            self._initialize_embeddings()
        
        try:
            # Use sentence_transformers to generate embeddings
            embeddings = self.model.encode(texts)
            # Convert numpy arrays to lists for compatibility
            return embeddings.tolist()
        except Exception as e:
            logger.error(f"Failed to get embeddings: {str(e)}")
            raise

class MilvusService:
    """Service for interacting with Milvus vector database."""
    
    def __init__(self, host: str | None = None, port: int | str | None = None):
        """Initialize the Milvus service.
        
        Args:
            host: Milvus host; defaults to settings.MILVUS_HOST
            port: Milvus port; defaults to settings.MILVUS_PORT
        """
        settings = get_settings()
        self.host = host or settings.MILVUS_HOST
        self.port = port or settings.MILVUS_PORT
        self._connect()
    
    def _connect(self) -> None:
        """Connect to Milvus."""
        try:
            connections.connect(host=self.host, port=self.port)
            logger.info(f"Connected to Milvus at {self.host}:{self.port}")
        except Exception as e:
            logger.error(f"Failed to connect to Milvus: {str(e)}")
            raise
    
    def disconnect(self) -> None:
        """Disconnect from Milvus."""
        try:
            connections.disconnect()
            logger.info("Disconnected from Milvus")
        except Exception as e:
            logger.error(f"Failed to disconnect from Milvus: {str(e)}")
    
    def get_collection(self, collection_name: str) -> Collection:
        """Get a Milvus collection.
        
        Args:
            collection_name: Name of the collection
            
        Returns:
            Milvus collection
            
        Raises:
            ValueError: If the collection does not exist
        """
        if not utility.has_collection(collection_name):
            raise ValueError(f"Collection '{collection_name}' does not exist")
        
        return Collection(collection_name)
    
    def search(self, collection_name: str, query_embedding: list[float], 
           top_k: int | None = None, search_field: str = "embedding", 
           output_fields: list[str] = None) -> list[dict[str, Any]]:
        """Search for similar vectors in a collection.
        
        Args:
            collection_name: Name of the collection to search
            query_embedding: Query embedding vector
            top_k: Number of results to return
            search_field: Field to search on
            output_fields: Fields to return in results
            
        Returns:
            List of search results
        """
        collection = None
        top_k = top_k or get_settings().TOP_K
        try:
            collection = self.get_collection(collection_name)
            collection.load()
            
            search_params = {
                "metric_type": "COSINE",
                "params": {"nprobe": 10}
            }
            
            results = collection.search(
                data=[query_embedding],
                anns_field=search_field,
                param=search_params,
                limit=top_k,
                output_fields=output_fields or ["content", "metadata"]
            )
            
            # Format results
            formatted_results = []
            for hits in results:
                for hit in hits:
                    result = {
                        "id": hit.id,
                        "score": hit.score,
                        "content": getattr(hit, "content", ""),  # Fix: use getattr instead of .get()
                        "metadata": getattr(hit, "metadata", {})  # Fix: use getattr instead of .get()
                    }
                    formatted_results.append(result)
            
            return formatted_results
        except Exception as e:
            logger.error(f"Failed to search Milvus: {str(e)}")
            raise
        finally:
            # Release even when the search raised, or the collection stays loaded.
            if collection is not None:
                try:
                    collection.release()
                except Exception as e:
                    logger.warning(f"Failed to release collection: {str(e)}")


def check_milvus() -> None:
    """Raise if Milvus cannot be reached (used by /health).

    Deliberately does not build a ContextRetriever, which would load the
    embedding model.
    """
    settings = get_settings()
    connections.connect(host=settings.MILVUS_HOST, port=settings.MILVUS_PORT, timeout=5)
    utility.list_collections(timeout=5)


class ContextRetriever:
    """Service for retrieving context from Milvus."""
    
    def __init__(self, collection_name: str | None = None):
        """Initialize the context retriever.
        
        Args:
            collection_name: Name of the Milvus collection; defaults to settings.COLLECTION_NAME
        """
        self.collection_name = collection_name or get_settings().COLLECTION_NAME
        self.embedding_service = EmbeddingService()
        self.milvus_service = MilvusService()
    
    def retrieve(self, query: str, top_k: int | None = None) -> list[dict[str, Any]]:
        """Retrieve context for a query.
        
        Args:
            query: Query text
            top_k: Number of results to return
            
        Returns:
            List of context items
        """
        top_k = top_k or get_settings().TOP_K
        try:
            # Get query embedding
            query_embedding = self.embedding_service.get_embeddings([query])[0]
            
            # Search Milvus
            results = self.milvus_service.search(
                self.collection_name, 
                query_embedding, 
                top_k=top_k
            )
            
            # Format results
            context_items = []
            for result in results:
                context_items.append({
                    "text": result["content"],  # Map content to text for compatibility
                    "metadata": result["metadata"]
                })
            
            return context_items
        except Exception as e:
            logger.error(f"Failed to retrieve context: {str(e)}")
            raise

# Built on first use, not at import.
#
# ContextRetriever() constructs an EmbeddingService, which calls
# SentenceTransformer(model_name) and downloads the model from HuggingFace, and
# a MilvusService, which opens a connection. Doing that at module scope meant
# `import src.tools` needed the network and a running Milvus - so the module
# could not be imported to read, test, or type-check it, and any consumer paid
# the download whether or not it ever retrieved anything.
_context_retriever: "ContextRetriever | None" = None


def get_context_retriever() -> ContextRetriever:
    """Return the process-wide retriever, constructing it on first call."""
    global _context_retriever
    if _context_retriever is None:
        _context_retriever = ContextRetriever()
    return _context_retriever

@tool
def retrieve_context(query: str) -> list[Document] | str:
    """Retrieve relevant context about DataNinja from the knowledge base. The knowledge base is a Milvus vector store.  Any queries about DataNinja should be answered using this tool.
    
    Args:
        query: The search query.
        
    Returns:
        List of the content of the relevant documents with their content and metadata.
        If the knowledge base cannot be queried, a string starting with
        "ERROR:" describing the failure (never an empty list).
    """
    try:
        # Get context from the retriever
        context_items = get_context_retriever().retrieve(query)
        
        # Convert to Document objects
        documents = []
        for item in context_items:
            documents.append(
                Document(
                    page_content=item["text"],
                    metadata=item["metadata"]
                )
            )
        
        return documents
    except Exception as e:
        logger.error(f"Error retrieving context: {str(e)}")
        return (
            f"{RETRIEVAL_ERROR_PREFIX} the knowledge base could not be queried "
            f"({type(e).__name__}: {e}). This is a service failure, not an absence "
            "of documents. Tell the user the knowledge base is currently unavailable; "
            "do not answer as if no relevant documents exist."
        )

@tool
def multiply(a: int, b: int) -> int:
    """Multiply two numbers.
    
    Args:
        a: First number
        b: Second number
        
    Returns:
        Product of the two numbers
    """
    return a * b 