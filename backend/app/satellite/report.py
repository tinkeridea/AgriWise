"""Field Intelligence Report builder using persisted satellite observations."""

from typing import Literal
from uuid import UUID

from app.models import FieldIntelligenceReportResponse, FieldObservationResponse
from app.satellite.ndvi import NDVI_SAFETY_DISCLAIMER


def build_field_intelligence_report(
    field_id: UUID,
    field_name: str,
    observations: list[FieldObservationResponse],
) -> FieldIntelligenceReportResponse:
    """Build a provenance-aware NDVI report prioritizing real satellite observations."""
    sorted_obs = sorted(
        observations,
        key=lambda obs: (obs.observation_date, obs.created_at),
        reverse=True,
    )

    real_valid = [
        obs for obs in sorted_obs if not obs.is_demo and obs.ndvi_avg is not None
    ]
    demo_valid = [
        obs for obs in sorted_obs if obs.is_demo and obs.ndvi_avg is not None
    ]

    data_mode: Literal["real", "demo", "unavailable"]
    if real_valid:
        selected = real_valid
        data_mode = "real"
        is_demo = False
    elif demo_valid:
        selected = demo_valid
        data_mode = "demo"
        is_demo = True
    else:
        selected = []
        data_mode = "unavailable"
        is_demo = False

    latest = selected[0] if len(selected) >= 1 else None
    previous = selected[1] if len(selected) >= 2 else None

    latest_ndvi = latest.ndvi_avg if latest is not None else None
    previous_ndvi = previous.ndvi_avg if previous is not None else None

    ndvi_change_abs: float | None = None
    ndvi_change_pct: float | None = None
    if latest_ndvi is not None and previous_ndvi is not None:
        ndvi_change_abs = round(latest_ndvi - previous_ndvi, 4)
        if abs(previous_ndvi) > 1e-6:
            ndvi_change_pct = round((ndvi_change_abs / previous_ndvi) * 100.0, 2)

    if latest is None:
        interpretation = (
            "Insufficient valid NDVI observation data to generate a vegetation "
            "greenness report for this field. NDVI measures surface vegetation "
            "greenness only and does not diagnose crop health, disease, yield, "
            "soil moisture, or irrigation requirements."
        )
        sufficient_data = False
    elif previous is None or ndvi_change_abs is None:
        interpretation = (
            f"Latest recorded NDVI on {latest.observation_date.isoformat()} is "
            f"{latest.ndvi_avg:.4f}, indicating current surface vegetation greenness. "
            "At least two valid observations from the same data mode are required "
            "to calculate a change trend. NDVI does not prove crop health, disease, "
            "yield, soil moisture, or irrigation requirements."
        )
        sufficient_data = True
    else:
        if ndvi_change_abs > 0.005:
            trend_word = "increased"
        elif ndvi_change_abs < -0.005:
            trend_word = "decreased"
        else:
            trend_word = "remained relatively stable"

        pct_clause = (
            f" ({ndvi_change_pct:+.2f}%)" if ndvi_change_pct is not None else ""
        )
        interpretation = (
            f"Vegetation greenness (NDVI) {trend_word} from "
            f"{previous.ndvi_avg:.4f} on {previous.observation_date.isoformat()} to "
            f"{latest.ndvi_avg:.4f} on {latest.observation_date.isoformat()} "
            f"(change: {ndvi_change_abs:+.4f}{pct_clause}). "
            "NDVI reflects vegetation greenness only and does not prove crop health, "
            "disease, yield, soil moisture, or irrigation requirements."
        )
        sufficient_data = True

    return FieldIntelligenceReportResponse(
        field_id=field_id,
        field_name=field_name,
        data_mode=data_mode,
        is_demo=is_demo,
        sufficient_data=sufficient_data,
        valid_real_observations_count=len(real_valid),
        valid_demo_observations_count=len(demo_valid),
        total_observations_count=len(sorted_obs),
        latest_ndvi=latest_ndvi,
        previous_ndvi=previous_ndvi,
        ndvi_change_abs=ndvi_change_abs,
        ndvi_change_pct=ndvi_change_pct,
        latest_observation_date=latest.observation_date if latest else None,
        previous_observation_date=previous.observation_date if previous else None,
        source=latest.source if latest else None,
        computation_method=latest.computation_method if latest else None,
        cloud_cover_pct=latest.cloud_cover_pct if latest else None,
        interpretation=interpretation,
        safety_disclaimer=NDVI_SAFETY_DISCLAIMER,
        observations_used=selected,
    )
