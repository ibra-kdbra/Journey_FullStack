"""Application settings and the Ollama chat-model factory.

``Settings`` is the single source of configuration (Milvus, Ollama, RAG, auth).
Nothing here reads the environment at import time: ``get_settings()`` builds the
object on first use, so importing this module needs no environment variables.
"""

import logging
from abc import ABC, abstractmethod
from functools import lru_cache

from langchain_core.language_models.chat_models import BaseChatModel
from langchain_ollama import ChatOllama
from pydantic import Field
from pydantic_settings import BaseSettings

logger = logging.getLogger(__name__)


class Settings(BaseSettings):
    """Application settings."""
    # Milvus Configuration
    MILVUS_HOST: str = Field(..., description="Milvus service hostname")
    MILVUS_PORT: int = Field(..., description="Milvus service port")
    EMBEDDING_MODEL: str = Field(
        default="sentence-transformers/all-MiniLM-L6-v2",
        description="Sentence-transformers model used to embed queries",
    )
    COLLECTION_NAME: str = Field(default="document_chunks", description="Milvus collection to search")
    TOP_K: int = Field(default=3, description="Number of chunks retrieved per query")

    # Ollama Configuration
    OLLAMA_HOST: str = Field(..., description="Ollama service URL")
    OLLAMA_MODEL: str = Field(default="qwen2:7b", description="Default Ollama model to use")

    ALLOWED_MODELS: str = Field(
        default="",
        description="Comma-separated extra Ollama models clients may request via ChatRequest.model "
        "(OLLAMA_MODEL is always allowed)",
    )

    # RAG Configuration
    CHUNK_SIZE: int = Field(default=500, description="Size of text chunks for processing")
    CHUNK_OVERLAP: int = Field(default=100, description="Overlap between chunks")
    MAX_TOKENS: int = Field(default=2048, description="Maximum tokens for model output")
    TEMPERATURE: float = Field(default=0.7, description="Model temperature setting")

    # Logging Configuration
    LOG_LEVEL: str = Field(default="INFO", description="Logging level")

    # Security Configuration
    API_KEY: str = Field(
        ...,
        min_length=16,
        description="Shared secret clients must send in the X-API-Key header (required; no default)",
    )
    CORS_ORIGINS: str = Field(
        default="http://localhost:8501,http://localhost:3000",
        description="Comma-separated list of allowed CORS origins"
    )

    class Config:
        env_file = ".env"
        case_sensitive = True
        extra = "ignore"

    @property
    def allowed_models(self) -> list[str]:
        """Models a request may select: the default plus ALLOWED_MODELS."""
        extra = [m.strip() for m in self.ALLOWED_MODELS.split(",") if m.strip()]
        return [self.OLLAMA_MODEL, *[m for m in extra if m != self.OLLAMA_MODEL]]

    @property
    def allowed_origins(self) -> list[str]:
        """Get list of allowed CORS origins."""
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",")]


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return the process-wide settings, loading them on first call."""
    return Settings()


class ModelFactory(ABC):
    """Abstract factory for creating chat models."""

    @abstractmethod
    def create_model(
        self,
        model_name: str | None = None,
        system_prompt: str | None = None,
        format: str | None = "json",
        verbose: bool | None = True,
    ) -> BaseChatModel:
        """Create a chat model instance."""


class OllamaModelFactory(ModelFactory):
    """Factory for creating Ollama chat models."""

    def __init__(self, settings: Settings | None = None):
        """Initialize the factory with settings (defaults to ``get_settings()``)."""
        self.settings = settings or get_settings()

    def create_model(
        self,
        model_name: str | None = None,
        system_prompt: str | None = None,
        format: str | None = "json",
        verbose: bool | None = True,
    ) -> BaseChatModel:
        """Create an Ollama chat model instance.

        Args:
            model_name: Optional model name to override the default from settings.
            system_prompt: Optional system prompt set on the model. The agent
                graph already prepends its own system message, so it passes none.
            format: Ollama output format ("json" or None).
            verbose: Whether the model logs verbosely.

        Returns:
            A configured ChatOllama instance.
        """
        model = (model_name or self.settings.OLLAMA_MODEL).strip()
        logger.info(f"Calling Ollama model with name: {model}")

        extra = {"system": system_prompt} if system_prompt else {}
        return ChatOllama(
            model=model,
            base_url=self.settings.OLLAMA_HOST,
            temperature=self.settings.TEMPERATURE,
            num_predict=self.settings.MAX_TOKENS,
            format=format,
            verbose=verbose,
            **extra,
        )
