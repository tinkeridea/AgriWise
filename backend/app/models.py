"""Pydantic models and geometry validation for farmers and fields."""

from datetime import date, datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field, field_validator

PreferredLanguage = Literal["Hindi", "Hinglish", "English"]
AreaUnit = Literal["acres", "hectares"]


class FarmerBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    preferred_language: PreferredLanguage = "English"
    location: str | None = Field(default=None, max_length=200)

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Farmer name cannot be empty.")
        return cleaned

    @field_validator("location")
    @classmethod
    def strip_location(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class FarmerCreate(FarmerBase):
    is_demo: bool = False


class FarmerUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    preferred_language: PreferredLanguage | None = None
    location: str | None = Field(default=None, max_length=200)

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Farmer name cannot be empty.")
        return cleaned


class FarmerResponse(FarmerBase):
    id: UUID
    is_demo: bool
    created_at: datetime
    updated_at: datetime


class GeoJSONPolygon(BaseModel):
    """Validates a GeoJSON Polygon with a closed exterior ring in WGS84."""

    type: Literal["Polygon"]
    coordinates: list[list[list[float]]]

    @field_validator("coordinates")
    @classmethod
    def validate_polygon_rings(
        cls, value: list[list[list[float]]]
    ) -> list[list[list[float]]]:
        if not value or len(value[0]) < 4:
            raise ValueError(
                "Polygon exterior ring must contain at least 4 coordinate pairs."
            )

        for ring in value:
            if len(ring) < 4:
                raise ValueError("Each polygon ring must have at least 4 positions.")
            for pos in ring:
                if len(pos) < 2:
                    raise ValueError("Each coordinate must be [longitude, latitude].")
                lng, lat = pos[0], pos[1]
                if not (-180.0 <= lng <= 180.0 and -90.0 <= lat <= 90.0):
                    raise ValueError(
                        "Coordinates must be valid WGS84 [longitude, latitude]."
                    )
            if ring[0][:2] != ring[-1][:2]:
                raise ValueError("Polygon ring must be closed (first == last point).")

        unique_vertices = {(pt[0], pt[1]) for pt in value[0][:-1]}
        if len(unique_vertices) < 3:
            raise ValueError("Polygon must have at least 3 distinct vertices.")
        return value


class FieldCreate(BaseModel):
    farmer_id: UUID
    name: str = Field(..., min_length=1, max_length=150)
    crop_name: str = Field(..., min_length=1, max_length=100)
    sowing_date: date
    irrigation_source: str = Field(..., min_length=1, max_length=100)
    area_unit: AreaUnit = "hectares"
    boundary_geojson: GeoJSONPolygon
    boundary_confirmed: bool

    @field_validator("name", "crop_name", "irrigation_source")
    @classmethod
    def strip_required_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field value cannot be blank.")
        return cleaned

    @field_validator("boundary_confirmed")
    @classmethod
    def require_confirmation(cls, value: bool) -> bool:
        if not value:
            raise ValueError(
                "Explicit farmer confirmation is required before saving a field boundary."
            )
        return value


class FieldUpdate(BaseModel):
    farmer_id: UUID
    name: str | None = Field(default=None, min_length=1, max_length=150)
    crop_name: str | None = Field(default=None, min_length=1, max_length=100)
    sowing_date: date | None = None
    irrigation_source: str | None = Field(default=None, min_length=1, max_length=100)
    area_unit: AreaUnit | None = None
    boundary_geojson: GeoJSONPolygon | None = None
    boundary_confirmed: bool | None = None

    @field_validator("name", "crop_name", "irrigation_source")
    @classmethod
    def strip_optional_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field value cannot be blank.")
        return cleaned


class FieldResponse(BaseModel):
    id: UUID
    farmer_id: UUID
    name: str
    crop_name: str
    sowing_date: date
    irrigation_source: str
    area_unit: AreaUnit
    reported_area: float
    calculated_area_hectares: float
    calculated_area_acres: float
    boundary_geojson: GeoJSONPolygon
    boundary_confirmed: bool
    created_at: datetime
    updated_at: datetime


class EarthEngineStatusResponse(BaseModel):
    provider: str
    enabled: bool
    configured: bool
    sdk_installed: bool
    status: str
    reason: str


class BandSample(BaseModel):
    nir: float | None = None
    red: float | None = None


class ObservationNDVICreate(BaseModel):
    """Input payload for calculating and storing NDVI from NIR/Red band measurements."""

    farmer_id: UUID
    observation_date: date
    source: str = Field(
        default="Calculated Sentinel-2 Band Input",
        min_length=1,
        max_length=120,
    )
    nir: float | None = None
    red: float | None = None
    samples: list[BandSample] | None = None
    cloud_cover_pct: float | None = Field(default=None, ge=0.0, le=100.0)
    data_quality: str | None = Field(default=None, max_length=60)
    notes: str | None = Field(default=None, max_length=500)


class FieldObservationResponse(BaseModel):
    id: UUID
    field_id: UUID
    observation_date: date
    source: str
    ndvi_avg: float | None
    ndvi_min: float | None
    ndvi_max: float | None
    cloud_cover_pct: float | None
    data_quality: str | None
    condition_summary: str
    is_demo: bool
    computation_method: Literal["demo_seed", "calculated"]
    notes: str | None
    created_at: datetime


class FieldObservationsListResponse(BaseModel):
    field_id: UUID
    field_name: str
    data_mode: Literal["real", "demo", "mixed", "unavailable"]
    is_demo: bool
    provider_status: EarthEngineStatusResponse
    latest_observation: FieldObservationResponse | None
    observations: list[FieldObservationResponse]
    safety_disclaimer: str


class FieldIntelligenceReportResponse(BaseModel):
    field_id: UUID
    field_name: str
    data_mode: Literal["real", "demo", "unavailable"]
    is_demo: bool
    sufficient_data: bool
    valid_real_observations_count: int
    valid_demo_observations_count: int
    total_observations_count: int
    latest_ndvi: float | None = None
    previous_ndvi: float | None = None
    ndvi_change_abs: float | None = None
    ndvi_change_pct: float | None = None
    latest_observation_date: date | None = None
    previous_observation_date: date | None = None
    source: str | None = None
    computation_method: Literal["demo_seed", "calculated"] | None = None
    cloud_cover_pct: float | None = None
    interpretation: str
    safety_disclaimer: str
    observations_used: list[FieldObservationResponse]


class LLMProviderStatusResponse(BaseModel):
    provider: str
    model: str
    available: bool
    configured: bool
    status: str
    reason: str


class SpeechProviderStatusResponse(BaseModel):
    stt_provider: str
    stt_enabled: bool
    stt_status: str
    stt_fallback: str
    tts_provider: str
    tts_enabled: bool
    tts_status: str
    tts_fallback: str
    credentials_configured: bool
    reason: str
    gemini_transcribe_enabled: bool = False
    gemini_transcribe_model: str = "gemini-3.5-transcribe"


class VoiceTranscribeResponse(BaseModel):
    transcript: str
    detected_language: str | None = None
    provider: str = "gemini"
    model: str = "gemini-3.5-transcribe"


class AssistantStatusResponse(BaseModel):
    active_llm: LLMProviderStatusResponse
    ollama: LLMProviderStatusResponse
    gemini: LLMProviderStatusResponse
    speech: SpeechProviderStatusResponse


class AssistantQueryRequest(BaseModel):
    farmer_id: UUID
    field_id: UUID | None = None
    question: str = Field(..., min_length=1, max_length=1000)
    language: PreferredLanguage = "Hinglish"
    save_history: bool = False

    @field_validator("question")
    @classmethod
    def strip_question(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Question cannot be blank.")
        return cleaned


class GroundedContextResponse(BaseModel):
    farmer_id: str
    farmer_name: str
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
    latest_observation: dict | None
    previous_observation: dict | None
    ndvi_change_delta: float | None
    recent_observations: list[dict]
    safety_disclaimer: str


class AssistantQueryResponse(BaseModel):
    answer: str
    language: PreferredLanguage
    provider: str
    model: str
    saved_to_history: bool
    grounded_context: GroundedContextResponse
    safety_disclaimer: str


class SpeechSynthesizeRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=2000)
    language: PreferredLanguage = "Hinglish"


class SpeechTranscribeRequest(BaseModel):
    audio_base64: str = Field(..., min_length=1)
    language: PreferredLanguage = "Hinglish"
