"""Application configuration loaded from environment variables."""

import os
from dataclasses import dataclass


def _parse_bool(value: str | None, default: bool = False) -> bool:
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


def _parse_float(value: str | None, default: float) -> float:
    if value is None or not value.strip():
        return default
    try:
        parsed = float(value)
        return parsed if parsed > 0 else default
    except ValueError:
        return default


def _parse_int(value: str | None, default: int) -> int:
    if value is None or not value.strip():
        return default
    try:
        parsed = int(value)
        return parsed if parsed > 0 else default
    except ValueError:
        return default


@dataclass(frozen=True)
class Settings:
    """Runtime settings for the AgriWise backend."""

    app_name: str = "AgriWise API"
    version: str = "0.1.0"
    database_url: str = os.getenv(
        "DATABASE_URL",
        "postgresql://agriwise:agriwise_dev@localhost:5432/agriwise",
    )
    demo_mode: bool = _parse_bool(os.getenv("DEMO_MODE"), default=True)
    cors_origins: tuple[str, ...] = tuple(
        origin.strip()
        for origin in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",")
        if origin.strip()
    )
    gee_service_account: str = os.getenv("GEE_SERVICE_ACCOUNT", "").strip()
    gee_private_key_path: str = os.getenv("GEE_PRIVATE_KEY_PATH", "").strip()
    gee_private_key_json: str = os.getenv("GEE_PRIVATE_KEY_JSON", "").strip()
    gee_project_id: str = os.getenv("GEE_PROJECT_ID", "").strip()
    llm_provider: str = os.getenv("LLM_PROVIDER", "ollama").strip().lower()
    ollama_base_url: str = os.getenv(
        "OLLAMA_BASE_URL", "http://localhost:11434"
    ).strip().rstrip("/")
    ollama_model: str = os.getenv("OLLAMA_MODEL", "qwen3.5:4b").strip()
    ollama_probe_timeout: float = _parse_float(
        os.getenv("OLLAMA_PROBE_TIMEOUT"), default=5.0
    )
    ollama_generate_timeout: float = _parse_float(
        os.getenv("OLLAMA_GENERATE_TIMEOUT"), default=180.0
    )
    ollama_think: bool = _parse_bool(os.getenv("OLLAMA_THINK"), default=False)
    ollama_keep_alive: str = os.getenv("OLLAMA_KEEP_ALIVE", "10m").strip() or "10m"
    ollama_num_predict: int = _parse_int(
        os.getenv("OLLAMA_NUM_PREDICT"), default=350
    )
    gemini_api_key: str = os.getenv("GEMINI_API_KEY", "").strip()
    gemini_model: str = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip()
    gemini_transcribe_model: str = (
        os.getenv("GEMINI_TRANSCRIBE_MODEL", "gemini-3.5-transcribe").strip()
        or "gemini-3.5-transcribe"
    )
    google_application_credentials: str = os.getenv(
        "GOOGLE_APPLICATION_CREDENTIALS", ""
    ).strip()
    google_cloud_project_id: str = os.getenv(
        "GOOGLE_CLOUD_PROJECT_ID", ""
    ).strip()


def get_settings() -> Settings:
    """Return current settings from environment."""
    return Settings(
        database_url=os.getenv(
            "DATABASE_URL",
            "postgresql://agriwise:agriwise_dev@localhost:5432/agriwise",
        ),
        demo_mode=_parse_bool(os.getenv("DEMO_MODE"), default=True),
        cors_origins=tuple(
            origin.strip()
            for origin in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",")
            if origin.strip()
        ),
        gee_service_account=os.getenv("GEE_SERVICE_ACCOUNT", "").strip(),
        gee_private_key_path=os.getenv("GEE_PRIVATE_KEY_PATH", "").strip(),
        gee_private_key_json=os.getenv("GEE_PRIVATE_KEY_JSON", "").strip(),
        gee_project_id=os.getenv("GEE_PROJECT_ID", "").strip(),
        llm_provider=os.getenv("LLM_PROVIDER", "ollama").strip().lower(),
        ollama_base_url=os.getenv(
            "OLLAMA_BASE_URL", "http://localhost:11434"
        ).strip().rstrip("/"),
        ollama_model=os.getenv("OLLAMA_MODEL", "qwen3.5:4b").strip(),
        ollama_probe_timeout=_parse_float(
            os.getenv("OLLAMA_PROBE_TIMEOUT"), default=5.0
        ),
        ollama_generate_timeout=_parse_float(
            os.getenv("OLLAMA_GENERATE_TIMEOUT"), default=180.0
        ),
        ollama_think=_parse_bool(os.getenv("OLLAMA_THINK"), default=False),
        ollama_keep_alive=os.getenv("OLLAMA_KEEP_ALIVE", "10m").strip() or "10m",
        ollama_num_predict=_parse_int(
            os.getenv("OLLAMA_NUM_PREDICT"), default=350
        ),
        gemini_api_key=os.getenv("GEMINI_API_KEY", "").strip(),
        gemini_model=os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip(),
        gemini_transcribe_model=(
            os.getenv("GEMINI_TRANSCRIBE_MODEL", "gemini-3.5-transcribe").strip()
            or "gemini-3.5-transcribe"
        ),
        google_application_credentials=os.getenv(
            "GOOGLE_APPLICATION_CREDENTIALS", ""
        ).strip(),
        google_cloud_project_id=os.getenv(
            "GOOGLE_CLOUD_PROJECT_ID", ""
        ).strip(),
    )
