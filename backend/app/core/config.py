import json
from functools import lru_cache
from typing import Any, List, Literal, Optional, Union
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit
from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    PROJECT_NAME: str = "omniXperience API"
    VERSION: str = "2.0.0"
    API_V1_STR: str = "/api/v1"
    ENV: Literal["development", "test", "production"] = "development"

    # Database (PostgreSQL + pgvector in prod/docker; SQLite aiosqlite for fast local/test)
    DATABASE_URL: str = "sqlite+aiosqlite:///./omnixperience_dev.db"
    DATABASE_ECHO: bool = False

    @field_validator("DATABASE_URL", mode="before")
    @classmethod
    def normalize_database_url(cls, v: Any) -> Any:
        if not isinstance(v, str):
            return v
        url = v.strip()
        if url.startswith("postgres://"):
            url = "postgresql+asyncpg://" + url[len("postgres://") :]
        elif url.startswith("postgresql://"):
            url = "postgresql+asyncpg://" + url[len("postgresql://") :]

        if url.startswith("postgresql+asyncpg://"):
            parts = urlsplit(url)
            if parts.query:
                params = dict(parse_qsl(parts.query, keep_blank_values=True))
                params.pop("channel_binding", None)
                sslmode = params.pop("sslmode", None)
                if sslmode and "ssl" not in params:
                    if sslmode in {"require", "verify-ca", "verify-full"}:
                        params["ssl"] = "require"
                    elif sslmode == "disable":
                        params["ssl"] = "disable"
                url = urlunsplit(
                    (parts.scheme, parts.netloc, parts.path, urlencode(params), parts.fragment)
                )
        return url

    # Caching & Background Jobs (Valkey / Redis)
    REDIS_URL: Optional[str] = None
    CELERY_BROKER_URL: Optional[str] = None
    CELERY_RESULT_BACKEND: Optional[str] = None
    CELERY_TASK_ALWAYS_EAGER: bool = True

    # Security & Auth
    JWT_SECRET_KEY: str = "dev-only-insecure-secret-change-in-production-32bytes"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 14
    ALLOWED_ORIGINS: Union[List[str], str] = ["http://localhost:3000", "http://127.0.0.1:3000"]

    @field_validator("ALLOWED_ORIGINS", mode="before")
    @classmethod
    def parse_allowed_origins(cls, v: Any) -> List[str]:
        default = ["http://localhost:3000", "http://127.0.0.1:3000"]
        if v is None:
            return default
        if isinstance(v, list):
            cleaned = [str(item).strip() for item in v if str(item).strip()]
            return cleaned or default
        if isinstance(v, str):
            s = v.strip()
            if not s:
                return default
            if s.startswith("["):
                try:
                    parsed = json.loads(s)
                    if isinstance(parsed, list):
                        cleaned = [str(item).strip() for item in parsed if str(item).strip()]
                        return cleaned or default
                except json.JSONDecodeError:
                    pass
            cleaned = [item.strip() for item in s.split(",") if item.strip()]
            return cleaned or default
        return default

    # Optional External Providers
    GOOGLE_CLIENT_ID: Optional[str] = None
    GEMINI_API_KEY: Optional[str] = None
    GEMINI_MODEL: str = "gemini-2.0-flash"
    FASHION_CLIP_URL: str = "http://127.0.0.1:8001"
    OLLAMA_BASE_URL: str = "http://127.0.0.1:11434"
    OPEN_METEO_BASE_URL: str = "https://api.open-meteo.com/v1/forecast"
    OSRM_BASE_URL: Optional[str] = None
    NOMINATIM_BASE_URL: Optional[str] = None
    GTFS_FEED_URL: Optional[str] = None
    GTFS_RT_URL: Optional[str] = None
    TRANSIT_USER_AGENT: str = "omniXperience-OmniTransit/2.0 (respectful-client)"

    # Private Object Storage (S3 / MinIO or local private directory)
    STORAGE_BACKEND: Literal["local", "s3"] = "local"
    LOCAL_STORAGE_PATH: str = "./.storage"
    S3_ENDPOINT_URL: Optional[str] = None
    S3_BUCKET: Optional[str] = None
    S3_ACCESS_KEY_ID: Optional[str] = None
    S3_SECRET_ACCESS_KEY: Optional[str] = None
    S3_REGION: str = "us-east-1"
    MAX_UPLOAD_BYTES: int = 10 * 1024 * 1024  # 10 MB

    # Seed isolation
    ALLOW_DEMO_SEED: bool = True

    model_config = SettingsConfigDict(
        case_sensitive=True,
        env_file=".env",
        extra="ignore",
    )

    @model_validator(mode="after")
    def validate_production_settings(self) -> "Settings":
        if self.ENV == "production":
            if (
                not self.JWT_SECRET_KEY
                or "dev-only-insecure" in self.JWT_SECRET_KEY
                or len(self.JWT_SECRET_KEY) < 32
            ):
                raise ValueError(
                    "JWT_SECRET_KEY must be at least 32 characters and non-default in production."
                )
            if "*" in self.ALLOWED_ORIGINS:
                raise ValueError("ALLOWED_ORIGINS cannot contain '*' in production.")
            if self.ALLOW_DEMO_SEED:
                raise ValueError("ALLOW_DEMO_SEED must be False in production.")
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
