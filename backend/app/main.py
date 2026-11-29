"""AgriWise FastAPI entrypoint."""

from contextlib import asynccontextmanager
from datetime import datetime, timezone
import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.db import check_database_health
from app.routers import assistant, farmers, fields, observations
from app.satellite.earth_engine import get_earth_engine_status
from app.schema import SchemaInitializationError, ensure_schema

logger = logging.getLogger("agriwise.main")
settings = get_settings()


@asynccontextmanager
async def lifespan(app_instance: FastAPI):
    """Ensure PostgreSQL/PostGIS schema is initialized on startup if DB is reachable."""
    app_instance.state.schema_initialized = False
    app_instance.state.schema_error = None
    try:
        ensure_schema(get_settings().database_url)
        app_instance.state.schema_initialized = True
    except SchemaInitializationError as exc:
        app_instance.state.schema_error = str(exc)
        logger.error("Schema initialization failed on startup: %s", exc)
    yield


app = FastAPI(
    title=settings.app_name,
    version=settings.version,
    description="AgriWise backend API for farmer profiles and field management.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(settings.cors_origins),
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)

app.include_router(farmers.router)
app.include_router(fields.router)
app.include_router(observations.router)
app.include_router(assistant.router)


@app.get("/health", tags=["system"])
def health_check() -> dict[str, object]:
    """Return service, database, PostGIS, and demo mode status."""
    current_settings = get_settings()
    db_status = check_database_health(current_settings.database_url)
    ee_status = get_earth_engine_status(current_settings)
    overall_status = "ok" if db_status["connected"] else "degraded"

    return {
        "status": overall_status,
        "service": current_settings.app_name,
        "version": current_settings.version,
        "demo_mode": current_settings.demo_mode,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "database": {
            "connected": db_status["connected"],
            "postgis_enabled": bool(db_status["postgis_version"]),
            "postgis_version": db_status["postgis_version"],
            "schema_initialized": getattr(app.state, "schema_initialized", None),
            "schema_error": getattr(app.state, "schema_error", None),
            "error": db_status["error"],
        },
        "integrations": {
            "external_apis_connected": False,
            "earth_engine_enabled": ee_status.enabled,
            "earth_engine_status": ee_status.status,
            "mode": "demo" if current_settings.demo_mode else "standalone",
        },
    }
