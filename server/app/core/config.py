import logging
import os
import secrets
from pathlib import Path
from pydantic import BaseModel, Field
from typing import Optional

logger = logging.getLogger("systemrevamp.config")

BASE_DIR = Path(__file__).resolve().parents[3]
DATA_DIR = BASE_DIR / "server_data"
DATA_DIR.mkdir(parents=True, exist_ok=True)


def _get_or_create_secret(env_var_name: str, secret_filename: str) -> str:
    env_val = os.getenv(env_var_name)
    if env_val:
        return env_val
    secret_path = DATA_DIR / secret_filename
    if secret_path.exists():
        try:
            stored = secret_path.read_text(encoding="utf-8").strip()
            if stored:
                return stored
        except (OSError, UnicodeDecodeError) as e:
            logger.warning("Could not read persistent secret from %s: %s", secret_path, e)
    # Generate cryptographically strong 256-bit key
    new_secret = secrets.token_hex(32)
    try:
        secret_path.write_text(new_secret, encoding="utf-8")
        try:
            os.chmod(secret_path, 0o600)
        except OSError:
            pass
    except OSError as e:
        logger.warning("Could not persist secret to %s: %s (will regenerate on restart)", secret_path, e)
    return new_secret


class Settings(BaseModel):
    APP_NAME: str = "System Revamp Fleet Server"
    APP_VERSION: str = "2.0.0"
    ENV: str = os.getenv("APP_ENV", "development")
    
    # Server network config
    HOST: str = os.getenv("SERVER_HOST", "0.0.0.0")
    PORT: int = int(os.getenv("SERVER_PORT", "8000"))
    
    # Database (PostgreSQL 16 HA / SQLite)
    DATABASE_URL: str = os.getenv(
        "DATABASE_URL",
        f"sqlite:///{DATA_DIR / 'fleet.db'}"
    )
    DATABASE_READ_REPLICA_URL: Optional[str] = os.getenv("DATABASE_READ_REPLICA_URL", None)
    DATABASE_POOL_SIZE: int = int(os.getenv("DATABASE_POOL_SIZE", "50"))
    DATABASE_MAX_OVERFLOW: int = int(os.getenv("DATABASE_MAX_OVERFLOW", "50"))
    DATABASE_POOL_RECYCLE: int = int(os.getenv("DATABASE_POOL_RECYCLE", "1800"))

    # High-Throughput Telemetry Ingestion & Presence
    TELEMETRY_ASYNC_INGESTION: bool = os.getenv("TELEMETRY_ASYNC_INGESTION", "true").lower() in ("true", "1", "yes")
    PRESENCE_CACHE_TTL_SECONDS: int = int(os.getenv("PRESENCE_CACHE_TTL_SECONDS", "120"))
    PRESENCE_FLUSH_BATCH_SIZE: int = int(os.getenv("PRESENCE_FLUSH_BATCH_SIZE", "100"))
    
    # Security & Auth
    SECRET_KEY: str = Field(default_factory=lambda: _get_or_create_secret("SECRET_KEY", ".jwt_secret"))
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    
    # Device Token signing secret (HMAC master key; endpoints receive HKDF-derived per-device keys)
    DEVICE_SIGNING_KEY: str = Field(default_factory=lambda: _get_or_create_secret("DEVICE_SIGNING_KEY", ".device_signing_key"))
    # Separate signing key for offline intelligence bundles (never shared with endpoints)
    BUNDLE_SIGNING_KEY: str = Field(default_factory=lambda: _get_or_create_secret("BUNDLE_SIGNING_KEY", ".bundle_signing_key"))
    
    # Threat Intel
    VIRUSTOTAL_API_KEY: Optional[str] = os.getenv("VT_API_KEY", None)
    
    # Offline bundles & Installer storage
    STORAGE_DIR: Path = DATA_DIR / "storage"
    INSTALLER_DIR: Path = DATA_DIR / "installers"
    BUNDLE_DIR: Path = DATA_DIR / "bundles"
    
    # Rate Limits
    VT_RATE_LIMIT_PER_MINUTE: int = 4
    AUTH_RATE_LIMIT_PER_MINUTE: int = 15
    AGENT_POLL_INTERVAL_MINUTES: int = 5
    
    # CORS Security
    ALLOWED_ORIGINS: list = Field(default_factory=lambda: [
        origin.strip() for origin in os.getenv(
            "ALLOWED_ORIGINS",
            "http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173,http://127.0.0.1:5173,http://localhost:8000,http://127.0.0.1:8000"
        ).split(",") if origin.strip()
    ])

    # Distributed Caching & Rate Limiting (Redis Backend)
    REDIS_URL: Optional[str] = os.getenv("REDIS_URL", None)

    # Enterprise Identity: SSO & OIDC (Microsoft Entra ID / Okta)
    SSO_ENABLED: bool = os.getenv("SSO_ENABLED", "false").lower() in ("true", "1", "yes")
    SSO_PROVIDER: str = os.getenv("SSO_PROVIDER", "entra_id")  # entra_id, okta, google, generic
    SSO_CLIENT_ID: Optional[str] = os.getenv("SSO_CLIENT_ID", None)
    SSO_CLIENT_SECRET: Optional[str] = os.getenv("SSO_CLIENT_SECRET", None)
    SSO_ISSUER_URL: Optional[str] = os.getenv("SSO_ISSUER_URL", "https://login.microsoftonline.com/common/v2.0")
    SSO_REDIRECT_URI: str = os.getenv("SSO_REDIRECT_URI", "http://localhost:8000/api/v2/auth/sso/callback")
    SSO_ALLOW_MOCK_CLAIMS: bool = os.getenv("SSO_ALLOW_MOCK_CLAIMS", "false").lower() in ("true", "1", "yes")

    # Logging & Retention
    LOG_LEVEL: str = os.getenv("LOG_LEVEL", "INFO")
    LOG_FORMAT: str = os.getenv("LOG_FORMAT", "text")  # "text" or "json"
    LOG_FILE: Optional[str] = os.getenv("LOG_FILE", None)
    LOG_RETENTION_DAYS: int = int(os.getenv("LOG_RETENTION_DAYS", "30"))
    MAX_LOG_BATCH_SIZE: int = int(os.getenv("MAX_LOG_BATCH_SIZE", "500"))

    # Enterprise Directory Sync: SCIM 2.0 (RFC 7644)
    SCIM_ENABLED: bool = os.getenv("SCIM_ENABLED", "true").lower() in ("true", "1", "yes")
    SCIM_BEARER_TOKEN: str = Field(default_factory=lambda: _get_or_create_secret("SCIM_BEARER_TOKEN", ".scim_token"))


settings = Settings()
settings.STORAGE_DIR.mkdir(parents=True, exist_ok=True)
settings.INSTALLER_DIR.mkdir(parents=True, exist_ok=True)
settings.BUNDLE_DIR.mkdir(parents=True, exist_ok=True)
