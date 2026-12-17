"""Application configuration — loaded from environment variables."""

from functools import lru_cache
from secrets import token_urlsafe
from urllib.parse import urlparse
from typing import List

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore", populate_by_name=True)

    app_name: str = "4CHGM API"
    app_version: str = "0.2.0"
    environment: str = "development"
    debug: bool = False

    cors_origins: str = "http://localhost:3000"

    database_url: str = Field(default="", validation_alias="DATABASE_URL")
    redis_url: str = "redis://localhost:6379/0"

    jwt_secret: str = ""
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = Field(default=60, gt=0)
    refresh_token_expire_days: int = Field(default=30, gt=0)

    frontend_url: str = "http://localhost:3000"
    google_client_id: str = ""
    google_client_secret: str = Field(default="", repr=False)
    microsoft_client_id: str = ""
    microsoft_client_secret: str = Field(default="", repr=False)
    microsoft_tenant_id: str = ""
    smtp_host: str = ""
    smtp_port: int = Field(default=587, ge=1, le=65535)
    smtp_username: str = ""
    smtp_password: str = ""
    smtp_from: str = ""

    @property
    def production(self) -> bool:
        return self.environment.strip().lower() not in {"development", "dev", "test", "local"}

    @model_validator(mode="after")
    def validate_auth(self):
        placeholders = {
            "generate-a-64-char-random-secret-for-production",
            "change-me-in-production-use-64-char-secret",
        }
        if len(self.jwt_secret.strip()) < 32 or self.jwt_secret.strip() in placeholders:
            if self.production:
                raise ValueError("JWT_SECRET doit contenir au moins 32 caractères aléatoires.")
            self.jwt_secret = token_urlsafe(48)
        if self.jwt_algorithm not in {"HS256", "HS384", "HS512"}:
            raise ValueError("Algorithme JWT non pris en charge.")
        if self.production and "*" in self.cors_origin_list:
            raise ValueError("CORS_ORIGINS doit énumérer les origines de confiance.")
        return self

    @property
    def recovery_enabled(self) -> bool:
        origin = urlparse(self.frontend_url)
        protocols = {"https"} if self.production else {"https", "http"}
        return bool(
            self.smtp_host and self.smtp_from and origin.scheme in protocols and origin.hostname
            and not (origin.username or origin.password or origin.query or origin.fragment)
        )

    openai_api_key: str = ""
    openai_model: str = "gpt-4o-mini"
    openai_embedding_model: str = "text-embedding-3-small"
    embedding_dimensions: int = 1536

    # Cloudflare R2 (S3-compatible)
    r2_account_id: str = Field(default="", validation_alias="CLOUDFLARE_R2_ACCOUNT_ID")
    r2_access_key_id: str = Field(default="", validation_alias="CLOUDFLARE_R2_ACCESS_KEY")
    r2_secret_access_key: str = Field(default="", validation_alias="CLOUDFLARE_R2_SECRET_KEY")
    r2_bucket_uploads: str = "4chgm-uploads"
    r2_bucket_generated: str = "4chgm-generated"
    r2_bucket_diagrams: str = "4chgm-diagrams"
    r2_bucket_exports: str = "4chgm-exports"
    r2_public_base_url: str = ""

    celery_broker_url: str = ""
    celery_result_backend: str = ""

    sentry_dsn: str = ""

    @property
    def cors_origin_list(self) -> List[str]:
        origins: list[str] = []
        for raw in self.cors_origins.split(","):
            origin = raw.strip().rstrip("/")
            if origin and origin not in origins:
                origins.append(origin)
        return origins

    @property
    def r2_enabled(self) -> bool:
        return bool(self.r2_account_id and self.r2_access_key_id and self.r2_secret_access_key)

    @property
    def openai_enabled(self) -> bool:
        return bool(self.openai_api_key and self.openai_api_key != "sk-...")

    @property
    def celery_broker(self) -> str:
        return self.celery_broker_url or self.redis_url


@lru_cache
def get_settings() -> Settings:
    return Settings()
