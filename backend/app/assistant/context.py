"""Field-grounded context retrieval and strict multilingual prompt builder."""

import json
from dataclasses import dataclass
from typing import Any
from uuid import UUID

import psycopg
from fastapi import HTTPException, status

from app.models import FieldObservationResponse
from app.routers.observations import (
    _determine_data_mode,
    _load_or_seed_observations,
)
from app.satellite.ndvi import NDVI_SAFETY_DISCLAIMER


@dataclass(frozen=True)
class GroundedFieldContext:
    """Actual farmer, field, and observation context passed to the LLM."""

    farmer_id: str
    farmer_name: str
    farmer_location: str | None
    field_id: str | None
    field_name: str | None
    crop_name: str | None
    sowing_date: str | None
    irrigation_source: str | None
    reported_area: float | None
    area_unit: str | None
    data_mode: str
    is_demo_data: bool
    observations_available: bool
    latest_observation: dict[str, Any] | None
    previous_observation: dict[str, Any] | None
    ndvi_change_delta: float | None
    recent_observations: list[dict[str, Any]]
    safety_disclaimer: str

    def to_summary_dict(self) -> dict[str, Any]:
        return {
            "farmer_id": self.farmer_id,
            "farmer_name": self.farmer_name,
            "field_id": self.field_id,
            "field_name": self.field_name,
            "crop_name": self.crop_name,
            "sowing_date": self.sowing_date,
            "irrigation_source": self.irrigation_source,
            "reported_area": self.reported_area,
            "area_unit": self.area_unit,
            "data_mode": self.data_mode,
            "is_demo_data": self.is_demo_data,
            "observations_available": self.observations_available,
            "latest_observation": self.latest_observation,
            "previous_observation": self.previous_observation,
            "ndvi_change_delta": self.ndvi_change_delta,
            "recent_observations": self.recent_observations,
            "safety_disclaimer": self.safety_disclaimer,
        }


def _obs_to_dict(obs: FieldObservationResponse) -> dict[str, Any]:
    return {
        "observation_date": obs.observation_date.isoformat(),
        "source": obs.source,
        "ndvi_avg": obs.ndvi_avg,
        "ndvi_min": obs.ndvi_min,
        "ndvi_max": obs.ndvi_max,
        "cloud_cover_pct": obs.cloud_cover_pct,
        "data_quality": obs.data_quality,
        "condition_summary": obs.condition_summary,
        "is_demo": obs.is_demo,
        "computation_method": obs.computation_method,
    }


def load_grounded_context(
    conn: psycopg.Connection,
    farmer_id: UUID,
    field_id: UUID | None,
) -> GroundedFieldContext:
    """Resolve farmer, verify field ownership, and retrieve stored observations."""
    with conn.cursor() as cur:
        cur.execute(
            "SELECT id, name, location FROM farmers WHERE id = %s;",
            (str(farmer_id),),
        )
        farmer_row = cur.fetchone()
        if farmer_row is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Farmer not found.",
            )

        if field_id is not None:
            cur.execute(
                """
                SELECT id, farmer_id, name, crop_name, sowing_date,
                       irrigation_source, reported_area, area_unit
                FROM fields
                WHERE id = %s;
                """,
                (str(field_id),),
            )
            field_row = cur.fetchone()
            if field_row is None:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Field not found.",
                )
            if str(field_row[1]) != str(farmer_id):
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Field does not belong to this farmer.",
                )
        else:
            cur.execute(
                """
                SELECT id, farmer_id, name, crop_name, sowing_date,
                       irrigation_source, reported_area, area_unit
                FROM fields
                WHERE farmer_id = %s
                ORDER BY created_at DESC
                LIMIT 1;
                """,
                (str(farmer_id),),
            )
            field_row = cur.fetchone()

    if field_row is None:
        return GroundedFieldContext(
            farmer_id=str(farmer_row[0]),
            farmer_name=farmer_row[1],
            farmer_location=farmer_row[2],
            field_id=None,
            field_name=None,
            crop_name=None,
            sowing_date=None,
            irrigation_source=None,
            reported_area=None,
            area_unit=None,
            data_mode="unavailable",
            is_demo_data=False,
            observations_available=False,
            latest_observation=None,
            previous_observation=None,
            ndvi_change_delta=None,
            recent_observations=[],
            safety_disclaimer=NDVI_SAFETY_DISCLAIMER,
        )

    resolved_field_id = field_row[0]
    observations = _load_or_seed_observations(
        conn, resolved_field_id, order="desc"
    )
    data_mode = _determine_data_mode(observations)

    valid_obs = [obs for obs in observations if obs.ndvi_avg is not None]
    real_valid_obs = [obs for obs in valid_obs if not obs.is_demo]
    preferred_obs = real_valid_obs if real_valid_obs else valid_obs
    latest_obs = (
        preferred_obs[0]
        if preferred_obs
        else (observations[0] if observations else None)
    )
    prev_obs = preferred_obs[1] if len(preferred_obs) > 1 else None

    delta: float | None = None
    if (
        latest_obs is not None
        and prev_obs is not None
        and latest_obs.ndvi_avg is not None
        and prev_obs.ndvi_avg is not None
    ):
        delta = round(latest_obs.ndvi_avg - prev_obs.ndvi_avg, 4)

    return GroundedFieldContext(
        farmer_id=str(farmer_row[0]),
        farmer_name=farmer_row[1],
        farmer_location=farmer_row[2],
        field_id=str(resolved_field_id),
        field_name=field_row[2],
        crop_name=field_row[3],
        sowing_date=field_row[4].isoformat(),
        irrigation_source=field_row[5],
        reported_area=round(float(field_row[6]), 2),
        area_unit=field_row[7],
        data_mode=data_mode,
        is_demo_data=(data_mode == "demo"),
        observations_available=bool(observations),
        latest_observation=_obs_to_dict(latest_obs) if latest_obs else None,
        previous_observation=_obs_to_dict(prev_obs) if prev_obs else None,
        ndvi_change_delta=delta,
        recent_observations=[_obs_to_dict(obs) for obs in observations[:5]],
        safety_disclaimer=NDVI_SAFETY_DISCLAIMER,
    )


def build_assistant_prompts(
    question: str,
    language: str,
    context: GroundedFieldContext,
) -> tuple[str, str]:
    """Build strict system & user prompts grounded in retrieved field observations."""
    language_instruction = {
        "Hindi": (
            "Respond strictly in simple, farmer-friendly Hindi using Devanagari script "
            "(with technical terms like NDVI kept clear)."
        ),
        "Hinglish": (
            "Respond strictly in simple, farmer-friendly Hinglish (natural Roman-script Hindi + English mix) "
            "that a farmer can easily understand when read aloud."
        ),
        "English": (
            "Respond strictly in simple, farmer-friendly plain English suitable for reading aloud."
        ),
    }.get(language, "Respond in simple English.")

    system_prompt = (
        "You are AgriWise, a voice-first agricultural assistant.\n"
        f"{language_instruction}\n\n"
        "STRICT GROUNDING & SAFETY RULES:\n"
        "1. Use ONLY the facts provided in GROUNDED_FIELD_DATA below.\n"
        "2. Never invent NDVI numbers, dates, weather forecasts, soil moisture, disease/pest diagnoses, or irrigation prescriptions.\n"
        "3. Always state the exact observation date(s) and cloud/data-quality info when available.\n"
        "4. If is_demo_data is true or data_mode is 'demo', explicitly state that these observations are DEMO DATA (simulated sample values, not real satellite measurements).\n"
        "5. If observations_available is false or latest_observation is null, explicitly say that satellite observations are unavailable right now.\n"
        "6. Clearly explain that NDVI only shows vegetation greenness and relative canopy change, and cannot diagnose disease, soil moisture, or irrigation needs on its own.\n"
        "7. Keep the answer concise (3-5 short sentences suitable for speech playback) and end with ONE simple, safe next step (such as checking the field in person).\n"
    )

    user_prompt = (
        f"FARMER QUESTION: {question.strip()}\n\n"
        f"GROUNDED_FIELD_DATA:\n{json.dumps(context.to_summary_dict(), indent=2)}"
    )
    return system_prompt, user_prompt
