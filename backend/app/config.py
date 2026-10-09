from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import Optional

class Settings(BaseSettings):
    # App
    PROJECT_NAME: str = "VibeGuard"
    API_V1_STR: str = "/api"
    ENV: str = "development"
    DEBUG: bool = True
    
    # Paths
    BASE_DIR: Path = Path(__file__).resolve().parent.parent.parent
    BACKEND_DIR: Path = BASE_DIR / "backend"
    DEMO_TARGET_DIR: Path = BASE_DIR / "demo-target"
    DEMO_VULNERABLE_DIR: Path = DEMO_TARGET_DIR / "vulnerable"
    DEMO_WORKING_DIR: Path = DEMO_TARGET_DIR / "working"
    
    # Database
    DATABASE_URL: Optional[str] = None
    SQLITE_DB_PATH: str = str(BACKEND_DIR / "vibeguard.db")
    
    # Safety & Policy Defaults
    DEMO_TARGET_URL: str = "http://localhost:5001"
    DEMO_ALLOWLISTED_HOSTS: list[str] = ["localhost", "127.0.0.1", "::1"]
    MAX_REQUESTS_PER_SCAN: int = 60
    MAX_REQUESTS_PER_SECOND: int = 10
    REQUEST_TIMEOUT_SECONDS: float = 8.0
    MAX_RESPONSE_BODY_BYTES: int = 100_000
    
    # Demo & Cache
    DEMO_USE_CACHE: bool = True
    PASSPORT_SIGNING_KEY: str = "vibeguard_demo_secret_signing_key_nexora_2026_safe"
    
    # Optional LLM
    GEMINI_API_KEY: Optional[str] = None
    GEMINI_MODEL: str = "gemini-2.5-flash"
    
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )

settings = Settings()
