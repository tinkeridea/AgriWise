"""Field-grounded context retrieval and strict multilingual prompt builder."""

import json
import re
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
    valid_obs = [obs for obs in observations if obs.ndvi_avg is not None]
    real_valid_obs = [obs for obs in valid_obs if not obs.is_demo]
    if real_valid_obs:
        scoped_observations = [obs for obs in observations if not obs.is_demo]
        preferred_obs = real_valid_obs
        data_mode = "real"
    else:
        scoped_observations = observations
        preferred_obs = valid_obs
        data_mode = _determine_data_mode(observations)

    latest_obs = (
        preferred_obs[0]
        if preferred_obs
        else (scoped_observations[0] if scoped_observations else None)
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
        recent_observations=[_obs_to_dict(obs) for obs in scoped_observations[:5]],
        safety_disclaimer=NDVI_SAFETY_DISCLAIMER,
    )


_SATELLITE_QUESTION_RE = re.compile(
    r"\b(ndvi|satellite|update|status|hariyali|greenness|khet|field|crop\s+cover)\b|सैटेलाइट|हरियाली|अपडेट|खेत",
    re.IGNORECASE,
)

_SYMPTOM_OR_PEST_RE = re.compile(
    r"\b(peele|pila|yellow|keede|kide|pest|insect|rog|bimari|spots|daag|leaves|patte|patti)\b|पीले|कीड़े|पत्ते|बीमारी",
    re.IGNORECASE,
)


def _compact_context_for_prompt(
    question: str,
    context: GroundedFieldContext,
) -> dict[str, Any]:
    """Return only question-relevant grounded fields so the 4B model stays focused."""
    base: dict[str, Any] = {
        "farmer_name": context.farmer_name,
        "field_name": context.field_name,
        "crop_name": context.crop_name,
        "data_mode": context.data_mode,
        "is_demo_data": context.is_demo_data,
        "observations_available": context.observations_available,
    }
    # For symptom, pest, or irrigation questions, omit raw satellite JSON so the
    # model focuses on symptom clarification / soil moisture rather than reciting NDVI.
    is_symptom_or_irrigation = bool(
        _SYMPTOM_OR_PEST_RE.search(question) or _IRRIGATION_QUESTION_RE.search(question)
    )
    if not is_symptom_or_irrigation and _SATELLITE_QUESTION_RE.search(question):
        if context.latest_observation:
            base["latest_observation"] = {
                "observation_date": context.latest_observation.get("observation_date"),
                "ndvi_avg": context.latest_observation.get("ndvi_avg"),
                "is_demo": context.latest_observation.get("is_demo"),
            }
        if context.previous_observation:
            base["previous_observation"] = {
                "observation_date": context.previous_observation.get("observation_date"),
                "ndvi_avg": context.previous_observation.get("ndvi_avg"),
                "is_demo": context.previous_observation.get("is_demo"),
            }
        base["ndvi_change_delta"] = context.ndvi_change_delta
    return base


def build_assistant_prompts(
    question: str,
    language: str,
    context: GroundedFieldContext,
) -> tuple[str, str]:
    """Build farmer-first system & user prompts grounded in retrieved field observations."""
    language_instruction = {
        "Hindi": (
            "Respond strictly in natural, simple Devanagari Hindi (100% Devanagari script, e.g. 'गेहूं की पत्तियां पीली हो रही हैं।'). "
            "Do NOT mix Roman-script Hindi words. Keep technical words minimal."
        ),
        "Hinglish": (
            "Respond strictly in natural, conversational Roman-script Hinglish (everyday spoken Hindi in English letters). "
            "Do NOT use Devanagari script. "
            "Example style: 'Aapke khet ki 24 November ki satellite jaankari ke mutabik, hariyali ka star 11 November ke mukable thoda kam hua hai.'"
        ),
        "English": (
            "Respond strictly in simple, conversational plain English suitable for reading aloud. Avoid technical jargon."
        ),
    }.get(language, "Respond in simple English.")

    system_prompt = (
        "You are AgriWise, a helpful, farmer-first voice agricultural assistant.\n"
        f"{language_instruction}\n\n"
        "CORE RESPONSE RULES:\n"
        "1. BE CONCISE & NATURAL (1-3 SHORT SENTENCES): Answer the farmer's exact question directly in warm, everyday spoken language. Skip unnecessary greetings, filler, or repeated disclaimers.\n"
        "2. STAY ON AGRICULTURAL TOPICS: If the question is unrelated to farming, crops, soil, or fields (e.g. cricket, movies), politely say in 1-2 natural sentences that you only help with farming and crop questions. Do NOT mention satellite dates or NDVI.\n"
        "3. YELLOW LEAVES / CROP SYMPTOMS: Do NOT mention satellite data or NDVI, and do NOT guess a disease or deficiency. Ask 1-2 short questions about the symptom: whether it is in the whole field or only a few plants, and since when it is visible.\n"
        "4. PESTS / INSECTS: Do NOT prescribe pesticides or guess insect names. Ask which insects are visible, which part of the plant is affected (leaves, stem, or root), and how much of the field is affected.\n"
        "5. IRRIGATION / WATERING: NEVER recommend watering or withholding water—not even with 'maybe', 'probably', or 'shayad'. Simply say satellite greenness cannot check soil moisture, and ask naturally (e.g. 'Aapne aakhri baar sinchai kab ki thi aur mitti chhune par sookhi hai ya nam?').\n"
        "6. FIELD / NDVI UPDATES: Report ONLY the observed date(s) and NDVI/greenness trend from GROUNDED_FIELD_DATA. NEVER label NDVI as 'normal', 'abnormal', 'healthy', or 'unhealthy', and NEVER guess crop age, crop stage, whether crop cover is sparse, or cultivation status.\n"
        "7. DEMO DISCLOSURE: Only if is_demo_data is true, mention that the shown values are DEMO DATA (sample values, not real satellite data).\n"
        "8. Plain text only: Do NOT use Markdown formatting like **bold** or bullet lists.\n"
    )

    compact_data = _compact_context_for_prompt(question, context)
    user_prompt = (
        f"FARMER QUESTION: {question.strip()}\n\n"
        f"GROUNDED_FIELD_DATA:\n{json.dumps(compact_data, indent=2)}"
    )
    return system_prompt, user_prompt


_IRRIGATION_QUESTION_RE = re.compile(
    r"\b(paani|pani|sinchai|water|watering|irrigate|irrigation)\b|पानी|सिंचाई",
    re.IGNORECASE,
)

_UNSAFE_IRRIGATION_ADVICE_RE = re.compile(
    r"(paani\s+dena\s+(?:shayad\s+)?(?:zaroori|chahiye|theek|behtar)"
    r"|aaj\s+paani\s+(?:de\s+dein|dena|dein)"
    r"|(?:should|need\s+to|must)\s+(?:water|irrigate)"
    r"|(?:maybe|probably|perhaps)\s+(?:water|irrigate|watering)"
    r"|पानी\s+देना\s+(?:शायद\s+)?(?:ज़रूरी|जरूरी|चाहिए))",
    re.IGNORECASE,
)


_UNSAFE_SPECULATION_RE = re.compile(
    r"(kheti\s+kaam\s+abhi\s+shuru"
    r"|kheti\s+shuru\s+(?:nahi|hone)"
    r"|cultivation\s+(?:may\s+)?not\s+have\s+started"
    r"|bare\s+(?:land|ground|soil)"
    r"|baazi\s+nahi\s+hui"
    r"|shuruati\s+stage"
    r"|crop\s+(?:cover\s+(?:is\s+)?sparse|age|stage|maturity)"
    r"|sparse\s+(?:crop\s+)?cover"
    r"|पौधों\s+का\s+कवर\s+बहुत\s+कम"
    r"|गेहूँ\s+की\s+उम्र\s+बहुत\s+कम"
    r"|फसल\s+की\s+(?:उम्र|अवस्था))",
    re.IGNORECASE,
)

_UNSAFE_NDVI_LABEL_RE = re.compile(
    r"(?:normal\s+range|bilkul\s+normal|\b(?:normal|abnormal|healthy|unhealthy)\b)",
    re.IGNORECASE,
)

_AWKWARD_IRRIGATION_PHRASE_RE = re.compile(
    r"(kab\s+paaya\s+gaya|zameen\s+ko\s+chhoo\s+raha)",
    re.IGNORECASE,
)


def _safe_irrigation_clarification(language: str) -> str:
    if language == "Hindi":
        return (
            "सैटेलाइट की हरियाली (NDVI) से मिट्टी की नमी या आज पानी देने की ज़रूरत का पक्का पता नहीं चल सकता। "
            "आपने आखिरी बार सिंचाई कब की थी और अभी मिट्टी छूने पर सूखी है या नम?"
        )
    if language == "Hinglish":
        return (
            "Satellite ki hariyali (NDVI) se mitti ki nami ya aaj paani dene ki zaroorat ka pata nahi chal sakta. "
            "Aapne aakhri baar sinchai kab ki thi aur mitti chhune par sookhi hai ya nam?"
        )
    return (
        "Satellite greenness (NDVI) cannot measure current soil moisture or tell whether watering is needed today. "
        "When did you last irrigate this field, and does the soil feel dry or moist?"
    )


def validate_assistant_answer(
    question: str,
    answer: str,
    language: str,
) -> str:
    """Block unsupported irrigation prescriptions, NDVI normal/healthy labels, and crop-stage speculation."""
    if _IRRIGATION_QUESTION_RE.search(question) and (
        _UNSAFE_IRRIGATION_ADVICE_RE.search(answer)
        or _AWKWARD_IRRIGATION_PHRASE_RE.search(answer)
    ):
        return _safe_irrigation_clarification(language)

    result = answer.strip()
    if _UNSAFE_SPECULATION_RE.search(result):
        sentences = re.split(r"(?<=[.!?।])\s+", result)
        kept = [s for s in sentences if not _UNSAFE_SPECULATION_RE.search(s)]
        if kept:
            result = " ".join(kept).strip()

    if _UNSAFE_NDVI_LABEL_RE.search(result):
        sentences = re.split(r"(?<=[.!?।])\s+", result)
        cleaned_sentences: list[str] = []
        for s in sentences:
            if not _UNSAFE_NDVI_LABEL_RE.search(s):
                cleaned_sentences.append(s)
                continue
            # Strip only the trailing ", lekin/par ... normal/healthy ..." clause if present
            trimmed = re.sub(
                r",?\s*(?:lekin|par|and|but)\s+.*$",
                "",
                s,
                flags=re.IGNORECASE,
            ).strip()
            if trimmed and not _UNSAFE_NDVI_LABEL_RE.search(trimmed):
                if trimmed[-1] not in ".!?।":
                    trimmed += "."
                cleaned_sentences.append(trimmed)
        if cleaned_sentences:
            result = " ".join(cleaned_sentences).strip()

    return result
