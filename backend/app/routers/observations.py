"""Satellite vegetation intelligence and NDVI observation endpoints."""

from datetime import date, timedelta
from typing import Literal
from uuid import UUID

import psycopg
from fastapi import APIRouter, Body, HTTPException, Query, status
from pydantic import BaseModel, Field

from app.config import get_settings
from app.models import (
    EarthEngineStatusResponse,
    FieldIntelligenceReportResponse,
    FieldObservationResponse,
    FieldObservationsListResponse,
    ObservationNDVICreate,
)
from app.satellite.demo_provider import seed_demo_observations
from app.satellite.earth_engine import (
    EarthEngineUnavailableError,
    fetch_sentinel2_observations,
    get_earth_engine_status,
)
from app.satellite.ndvi import (
    NDVI_SAFETY_DISCLAIMER,
    NDVIValidationError,
    calculate_ndvi,
    describe_vegetation_condition,
    summarize_ndvi_samples,
)
from app.satellite.report import build_field_intelligence_report

router = APIRouter(tags=["satellite"])

_OBS_COLUMNS = (
    "id, field_id, observation_date, source, "
    "ndvi_avg, ndvi_min, ndvi_max, cloud_cover_pct, "
    "data_quality, is_demo, computation_method, notes, created_at"
)


def _row_to_observation(row: tuple) -> FieldObservationResponse:
    ndvi_avg = float(row[4]) if row[4] is not None else None
    return FieldObservationResponse(
        id=row[0],
        field_id=row[1],
        observation_date=row[2],
        source=row[3],
        ndvi_avg=ndvi_avg,
        ndvi_min=float(row[5]) if row[5] is not None else None,
        ndvi_max=float(row[6]) if row[6] is not None else None,
        cloud_cover_pct=float(row[7]) if row[7] is not None else None,
        data_quality=row[8],
        condition_summary=describe_vegetation_condition(ndvi_avg),
        is_demo=row[9],
        computation_method=row[10],
        notes=row[11],
        created_at=row[12],
    )


def _verify_field_ownership(
    cur: psycopg.Cursor,
    field_id: UUID,
    farmer_id: UUID | None,
) -> tuple[UUID, str]:
    cur.execute(
        "SELECT farmer_id, name FROM fields WHERE id = %s;",
        (str(field_id),),
    )
    row = cur.fetchone()
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Field not found.",
        )
    if farmer_id is not None and str(row[0]) != str(farmer_id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Field does not belong to this farmer.",
        )
    return row[0], row[1]


def _load_or_seed_observations(
    conn: psycopg.Connection,
    field_id: UUID,
    order: Literal["asc", "desc"] = "desc",
) -> list[FieldObservationResponse]:
    settings = get_settings()
    order_sql = "ASC" if order == "asc" else "DESC"
    with conn.cursor() as cur:
        cur.execute(
            f"SELECT {_OBS_COLUMNS} FROM field_observations "
            f"WHERE field_id = %s ORDER BY observation_date {order_sql}, created_at {order_sql};",
            (str(field_id),),
        )
        rows = cur.fetchall()

        if not rows and settings.demo_mode:
            seed_demo_observations(cur, field_id)
            conn.commit()
            cur.execute(
                f"SELECT {_OBS_COLUMNS} FROM field_observations "
                f"WHERE field_id = %s ORDER BY observation_date {order_sql}, created_at {order_sql};",
                (str(field_id),),
            )
            rows = cur.fetchall()

    return [_row_to_observation(row) for row in rows]


def _determine_data_mode(
    observations: list[FieldObservationResponse],
) -> Literal["real", "demo", "mixed", "unavailable"]:
    if not observations:
        return "unavailable"
    demo_flags = {obs.is_demo for obs in observations}
    if demo_flags == {True}:
        return "demo"
    if demo_flags == {False}:
        return "real"
    return "mixed"


@router.get("/api/satellite/status", response_model=EarthEngineStatusResponse)
def satellite_provider_status() -> EarthEngineStatusResponse:
    """Return explicit Google Earth Engine configuration and readiness status."""
    ee_status = get_earth_engine_status(get_settings())
    return EarthEngineStatusResponse(**ee_status.to_dict())


@router.get(
    "/api/fields/{field_id}/report",
    response_model=FieldIntelligenceReportResponse,
)
def get_field_intelligence_report(
    field_id: UUID,
    farmer_id: UUID | None = Query(default=None),
) -> FieldIntelligenceReportResponse:
    """Return a provenance-aware Field Intelligence Report from stored observations."""
    settings = get_settings()

    try:
        with psycopg.connect(settings.database_url, connect_timeout=5) as conn:
            with conn.cursor() as cur:
                _, field_name = _verify_field_ownership(cur, field_id, farmer_id)
                cur.execute(
                    f"SELECT {_OBS_COLUMNS} FROM field_observations "
                    "WHERE field_id = %s ORDER BY observation_date DESC, created_at DESC;",
                    (str(field_id),),
                )
                rows = cur.fetchall()

            observations = [_row_to_observation(row) for row in rows]
            return build_field_intelligence_report(
                field_id=field_id,
                field_name=field_name,
                observations=observations,
            )
    except HTTPException:
        raise
    except psycopg.Error as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Database error: {exc}",
        ) from exc


@router.get(
    "/api/fields/{field_id}/observations",
    response_model=FieldObservationsListResponse,
)
def get_field_observations(
    field_id: UUID,
    farmer_id: UUID | None = Query(default=None),
) -> FieldObservationsListResponse:
    """Retrieve all vegetation observations for a field, sorted newest first."""
    settings = get_settings()
    ee_status = get_earth_engine_status(settings)

    try:
        with psycopg.connect(settings.database_url, connect_timeout=5) as conn:
            with conn.cursor() as cur:
                _, field_name = _verify_field_ownership(cur, field_id, farmer_id)

            observations = _load_or_seed_observations(conn, field_id, order="desc")
            if not observations:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=(
                        "No satellite observations are available for this field. "
                        f"{ee_status.reason}"
                    ),
                )

            latest = next(
                (obs for obs in observations if obs.ndvi_avg is not None),
                observations[0],
            )
            data_mode = _determine_data_mode(observations)
            return FieldObservationsListResponse(
                field_id=field_id,
                field_name=field_name,
                data_mode=data_mode,
                is_demo=(data_mode == "demo"),
                provider_status=EarthEngineStatusResponse(**ee_status.to_dict()),
                latest_observation=latest,
                observations=observations,
                safety_disclaimer=NDVI_SAFETY_DISCLAIMER,
            )
    except HTTPException:
        raise
    except psycopg.Error as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Database error: {exc}",
        ) from exc


@router.get(
    "/api/fields/{field_id}/observations/latest",
    response_model=FieldObservationResponse,
)
def get_latest_field_observation(
    field_id: UUID,
    farmer_id: UUID | None = Query(default=None),
) -> FieldObservationResponse:
    """Retrieve the latest available observation for a field."""
    settings = get_settings()
    ee_status = get_earth_engine_status(settings)

    try:
        with psycopg.connect(settings.database_url, connect_timeout=5) as conn:
            with conn.cursor() as cur:
                _verify_field_ownership(cur, field_id, farmer_id)

            observations = _load_or_seed_observations(conn, field_id, order="desc")
            if not observations:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=(
                        "No satellite observations are available for this field. "
                        f"{ee_status.reason}"
                    ),
                )
            return next(
                (obs for obs in observations if obs.ndvi_avg is not None),
                observations[0],
            )
    except HTTPException:
        raise
    except psycopg.Error as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Database error: {exc}",
        ) from exc


@router.get(
    "/api/fields/{field_id}/observations/history",
    response_model=list[FieldObservationResponse],
)
def get_field_observation_history(
    field_id: UUID,
    farmer_id: UUID | None = Query(default=None),
    order: Literal["asc", "desc"] = Query(default="asc"),
) -> list[FieldObservationResponse]:
    """Retrieve observation history sorted by observation date."""
    settings = get_settings()
    ee_status = get_earth_engine_status(settings)

    try:
        with psycopg.connect(settings.database_url, connect_timeout=5) as conn:
            with conn.cursor() as cur:
                _verify_field_ownership(cur, field_id, farmer_id)

            observations = _load_or_seed_observations(conn, field_id, order=order)
            if not observations:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=(
                        "No satellite observation history is available for this field. "
                        f"{ee_status.reason}"
                    ),
                )
            return observations
    except HTTPException:
        raise
    except psycopg.Error as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Database error: {exc}",
        ) from exc


@router.post(
    "/api/fields/{field_id}/observations/ndvi",
    response_model=FieldObservationResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_calculated_ndvi_observation(
    field_id: UUID,
    payload: ObservationNDVICreate,
) -> FieldObservationResponse:
    """Validate NIR/Red reflectance inputs, calculate NDVI, and persist observation."""
    settings = get_settings()

    try:
        if payload.samples is not None:
            summary = summarize_ndvi_samples(
                [(sample.nir, sample.red) for sample in payload.samples]
            )
            ndvi_avg = summary.ndvi_avg
            ndvi_min = summary.ndvi_min
            ndvi_max = summary.ndvi_max
        else:
            ndvi_val = calculate_ndvi(payload.nir, payload.red)
            ndvi_avg = ndvi_val
            ndvi_min = ndvi_val
            ndvi_max = ndvi_val
    except NDVIValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc

    try:
        with psycopg.connect(settings.database_url, connect_timeout=5) as conn:
            with conn.cursor() as cur:
                _verify_field_ownership(cur, field_id, payload.farmer_id)
                cur.execute(
                    f"""
                    INSERT INTO field_observations (
                        field_id, observation_date, source,
                        ndvi_avg, ndvi_min, ndvi_max,
                        cloud_cover_pct, data_quality, is_demo,
                        computation_method, notes
                    )
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, FALSE, 'calculated', %s)
                    ON CONFLICT (field_id, observation_date, source, is_demo)
                    DO UPDATE SET
                        ndvi_avg = EXCLUDED.ndvi_avg,
                        ndvi_min = EXCLUDED.ndvi_min,
                        ndvi_max = EXCLUDED.ndvi_max,
                        cloud_cover_pct = EXCLUDED.cloud_cover_pct,
                        data_quality = EXCLUDED.data_quality,
                        notes = EXCLUDED.notes
                    RETURNING {_OBS_COLUMNS};
                    """,
                    (
                        str(field_id),
                        payload.observation_date,
                        payload.source.strip(),
                        ndvi_avg,
                        ndvi_min,
                        ndvi_max,
                        payload.cloud_cover_pct,
                        payload.data_quality or "Calculated from band inputs",
                        payload.notes,
                    ),
                )
                row = cur.fetchone()
                conn.commit()
                return _row_to_observation(row)
    except HTTPException:
        raise
    except psycopg.Error as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Database error: {exc}",
        ) from exc


class ObservationFetchRequest(BaseModel):
    farmer_id: UUID | None = None
    start_date: date | None = None
    end_date: date | None = None
    max_cloud_pct: float = Field(default=20.0, ge=0.0, le=100.0)


class ObservationFetchResponse(BaseModel):
    field_id: UUID
    status: Literal["fetched", "no_imagery"]
    scenes_found: int
    saved_count: int
    acquisition_dates: list[date]
    observations: list[FieldObservationResponse]


@router.post(
    "/api/fields/{field_id}/observations/fetch",
    response_model=ObservationFetchResponse,
)
def fetch_and_persist_sentinel2_observations(
    field_id: UUID,
    payload: ObservationFetchRequest = Body(default_factory=ObservationFetchRequest),
) -> ObservationFetchResponse:
    """Fetch real Sentinel-2 NDVI observations via Earth Engine and persist them."""
    settings = get_settings()
    end_date = payload.end_date or date.today()
    start_date = payload.start_date or (end_date - timedelta(days=30))
    if start_date > end_date:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="start_date must be on or before end_date.",
        )

    try:
        with psycopg.connect(settings.database_url, connect_timeout=5) as conn:
            with conn.cursor() as cur:
                _verify_field_ownership(cur, field_id, payload.farmer_id)
                cur.execute(
                    "SELECT ST_AsGeoJSON(geom)::json FROM fields WHERE id = %s;",
                    (str(field_id),),
                )
                geom_row = cur.fetchone()
                boundary_geojson = geom_row[0] if geom_row else None

            if (
                not isinstance(boundary_geojson, dict)
                or boundary_geojson.get("type") != "Polygon"
                or not boundary_geojson.get("coordinates")
            ):
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail="Field does not have a valid Polygon geometry.",
                )

            try:
                results = fetch_sentinel2_observations(
                    boundary_geojson=boundary_geojson,
                    start_date=start_date,
                    end_date=end_date,
                    max_cloud_pct=payload.max_cloud_pct,
                    settings=settings,
                )
            except EarthEngineUnavailableError as exc:
                raise HTTPException(
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                    detail=str(exc),
                ) from exc
            except Exception as exc:
                raise HTTPException(
                    status_code=status.HTTP_502_BAD_GATEWAY,
                    detail=f"Earth Engine retrieval failed: {exc}",
                ) from exc

            if not results:
                return ObservationFetchResponse(
                    field_id=field_id,
                    status="no_imagery",
                    scenes_found=0,
                    saved_count=0,
                    acquisition_dates=[],
                    observations=[],
                )

            saved: list[FieldObservationResponse] = []
            with conn.cursor() as cur:
                for item in results:
                    cur.execute(
                        f"""
                        INSERT INTO field_observations (
                            field_id, observation_date, source,
                            ndvi_avg, ndvi_min, ndvi_max,
                            cloud_cover_pct, data_quality, is_demo,
                            computation_method, notes
                        )
                        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, FALSE, %s, %s)
                        ON CONFLICT (field_id, observation_date, source, is_demo)
                        DO UPDATE SET
                            ndvi_avg = EXCLUDED.ndvi_avg,
                            ndvi_min = EXCLUDED.ndvi_min,
                            ndvi_max = EXCLUDED.ndvi_max,
                            cloud_cover_pct = EXCLUDED.cloud_cover_pct,
                            data_quality = EXCLUDED.data_quality,
                            computation_method = EXCLUDED.computation_method,
                            notes = EXCLUDED.notes
                        RETURNING {_OBS_COLUMNS};
                        """,
                        (
                            str(field_id),
                            item["observation_date"],
                            item["source"],
                            item["ndvi_avg"],
                            item["ndvi_min"],
                            item["ndvi_max"],
                            item["cloud_cover_pct"],
                            item["data_quality"],
                            item["computation_method"],
                            item["notes"],
                        ),
                    )
                    row = cur.fetchone()
                    if row:
                        saved.append(_row_to_observation(row))
                conn.commit()

            return ObservationFetchResponse(
                field_id=field_id,
                status="fetched",
                scenes_found=len(results),
                saved_count=len(saved),
                acquisition_dates=[obs.observation_date for obs in saved],
                observations=saved,
            )
    except HTTPException:
        raise
    except psycopg.Error as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Database error: {exc}",
        ) from exc
