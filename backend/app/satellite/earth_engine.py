"""Google Earth Engine (Sentinel-2) provider configuration and retrieval adapter."""

import importlib.util
import json
from dataclasses import dataclass
from datetime import date
from pathlib import Path
from typing import Any

from app.config import Settings, get_settings
from app.satellite.ndvi import calculate_ndvi


class EarthEngineUnavailableError(RuntimeError):
    """Raised when live Google Earth Engine retrieval is requested without usable credentials."""


@dataclass(frozen=True)
class EarthEngineStatus:
    """Explicit configuration and connectivity readiness for Google Earth Engine."""

    provider: str
    enabled: bool
    configured: bool
    sdk_installed: bool
    status: str
    reason: str

    def to_dict(self) -> dict[str, Any]:
        return {
            "provider": self.provider,
            "enabled": self.enabled,
            "configured": self.configured,
            "sdk_installed": self.sdk_installed,
            "status": self.status,
            "reason": self.reason,
        }


def _validate_service_account_json(raw_json: str) -> tuple[bool, str | None]:
    """Validate service-account JSON structure without exposing secret contents."""
    try:
        parsed = json.loads(raw_json)
    except (ValueError, TypeError):
        return (
            False,
            "Configured GEE_PRIVATE_KEY_JSON is not valid JSON. Live Sentinel-2 retrieval is disabled.",
        )

    if (
        not isinstance(parsed, dict)
        or not isinstance(parsed.get("private_key"), str)
        or not parsed.get("private_key", "").strip()
        or not isinstance(parsed.get("client_email"), str)
        or not parsed.get("client_email", "").strip()
    ):
        return (
            False,
            "Configured GEE_PRIVATE_KEY_JSON is missing required service-account fields. Live Sentinel-2 retrieval is disabled.",
        )

    return True, None


def get_earth_engine_status(settings: Settings | None = None) -> EarthEngineStatus:
    """Inspect environment and SDK availability without claiming live connectivity."""
    cfg = settings or get_settings()
    sdk_installed = importlib.util.find_spec("ee") is not None

    has_key_json = bool(cfg.gee_private_key_json)
    has_key_path = bool(cfg.gee_private_key_path)

    if not cfg.gee_service_account or not (has_key_json or has_key_path):
        return EarthEngineStatus(
            provider="Google Earth Engine (Sentinel-2)",
            enabled=False,
            configured=False,
            sdk_installed=sdk_installed,
            status="disabled",
            reason=(
                "Google Earth Engine credentials (GEE_SERVICE_ACCOUNT and "
                "GEE_PRIVATE_KEY_JSON or GEE_PRIVATE_KEY_PATH) are not configured. "
                "Live Sentinel-2 retrieval is disabled."
            ),
        )

    if has_key_json:
        valid_json, err_reason = _validate_service_account_json(
            cfg.gee_private_key_json
        )
        if not valid_json:
            return EarthEngineStatus(
                provider="Google Earth Engine (Sentinel-2)",
                enabled=False,
                configured=False,
                sdk_installed=sdk_installed,
                status="disabled",
                reason=err_reason
                or "Invalid GEE_PRIVATE_KEY_JSON. Live Sentinel-2 retrieval is disabled.",
            )
    else:
        key_path = Path(cfg.gee_private_key_path)
        if not key_path.is_file():
            return EarthEngineStatus(
                provider="Google Earth Engine (Sentinel-2)",
                enabled=False,
                configured=False,
                sdk_installed=sdk_installed,
                status="disabled",
                reason=(
                    "Configured GEE_PRIVATE_KEY_PATH does not exist on disk. "
                    "Live Sentinel-2 retrieval is disabled."
                ),
            )

    if not sdk_installed:
        return EarthEngineStatus(
            provider="Google Earth Engine (Sentinel-2)",
            enabled=False,
            configured=True,
            sdk_installed=False,
            status="disabled",
            reason=(
                "Credentials are present, but the earthengine-api Python SDK is not installed. "
                "Live Sentinel-2 retrieval is disabled."
            ),
        )

    return EarthEngineStatus(
        provider="Google Earth Engine (Sentinel-2)",
        enabled=True,
        configured=True,
        sdk_installed=True,
        status="ready",
        reason="Google Earth Engine credentials and SDK are configured for Sentinel-2 retrieval.",
    )


def _build_ee_credentials(ee_module: Any, cfg: Settings) -> Any:
    """Create Earth Engine ServiceAccountCredentials from JSON env var or local key file."""
    if cfg.gee_private_key_json:
        valid_json, err_reason = _validate_service_account_json(
            cfg.gee_private_key_json
        )
        if not valid_json:
            raise EarthEngineUnavailableError(
                err_reason or "Invalid GEE_PRIVATE_KEY_JSON."
            )
        return ee_module.ServiceAccountCredentials(
            cfg.gee_service_account,
            key_data=cfg.gee_private_key_json,
        )

    return ee_module.ServiceAccountCredentials(
        cfg.gee_service_account,
        cfg.gee_private_key_path,
    )


def fetch_sentinel2_observations(
    boundary_geojson: dict[str, Any],
    start_date: date,
    end_date: date,
    max_cloud_pct: float = 20.0,
    settings: Settings | None = None,
) -> list[dict[str, Any]]:
    """Minimal Sentinel-2 SR retrieval path when Earth Engine credentials are available."""
    status = get_earth_engine_status(settings)
    if not status.enabled:
        raise EarthEngineUnavailableError(status.reason)

    import ee  # type: ignore[import-not-found]

    cfg = settings or get_settings()
    credentials = _build_ee_credentials(ee, cfg)
    ee.Initialize(
        credentials=credentials,
        project=cfg.gee_project_id or None,
    )

    geometry = ee.Geometry.Polygon(boundary_geojson["coordinates"])
    collection = (
        ee.ImageCollection("COPERNICUS/S2_SR_HARMONIZED")
        .filterBounds(geometry)
        .filterDate(start_date.isoformat(), end_date.isoformat())
        .filter(ee.Filter.lte("CLOUDY_PIXEL_PERCENTAGE", max_cloud_pct))
        .sort("system:time_start", False)
    )

    images = collection.limit(10).getInfo().get("features", [])
    results: list[dict[str, Any]] = []

    for feature in images:
        props = feature.get("properties", {})
        image_id = feature.get("id")
        timestamp_ms = props.get("system:time_start")
        if not image_id or timestamp_ms is None:
            continue

        img = ee.Image(image_id).select(["B8", "B4"])
        stats = img.reduceRegion(
            reducer=ee.Reducer.mean().combine(
                ee.Reducer.minMax(), sharedInputs=True
            ),
            geometry=geometry,
            scale=10,
            maxPixels=1_000_000,
        ).getInfo()

        nir_mean = stats.get("B8_mean")
        red_mean = stats.get("B4_mean")
        if nir_mean is None or red_mean is None:
            continue

        ndvi_avg = calculate_ndvi(nir_mean, red_mean)
        obs_date = date.fromtimestamp(timestamp_ms / 1000.0)
        cloud_pct = props.get("CLOUDY_PIXEL_PERCENTAGE")

        results.append(
            {
                "observation_date": obs_date,
                "source": "Google Earth Engine (Sentinel-2 SR)",
                "ndvi_avg": ndvi_avg,
                "ndvi_min": None,
                "ndvi_max": None,
                "cloud_cover_pct": float(cloud_pct) if cloud_pct is not None else None,
                "data_quality": "Filtered Sentinel-2 SR",
                "is_demo": False,
                "computation_method": "calculated",
                "notes": f"Retrieved from COPERNICUS/S2_SR_HARMONIZED ({image_id}).",
            }
        )

    return results
