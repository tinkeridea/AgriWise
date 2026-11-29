"""Field management and PostGIS boundary CRUD endpoints."""

import json
from uuid import UUID

import psycopg
from fastapi import APIRouter, HTTPException, Query, status

from app.config import get_settings
from app.models import FieldCreate, FieldResponse, FieldUpdate, GeoJSONPolygon

router = APIRouter(prefix="/api/fields", tags=["fields"])

ACRES_PER_HECTARE = 2.471053814671653

_FIELD_COLUMNS = (
    "id, farmer_id, name, crop_name, sowing_date, irrigation_source, "
    "area_unit, reported_area, calculated_area_hectares, boundary_geojson, "
    "boundary_confirmed, created_at, updated_at"
)


def _row_to_field(row: tuple) -> FieldResponse:
    geojson_raw = row[9]
    if isinstance(geojson_raw, str):
        geojson_raw = json.loads(geojson_raw)
    area_ha = round(float(row[8]), 4)
    area_acres = round(area_ha * ACRES_PER_HECTARE, 4)
    return FieldResponse(
        id=row[0],
        farmer_id=row[1],
        name=row[2],
        crop_name=row[3],
        sowing_date=row[4],
        irrigation_source=row[5],
        area_unit=row[6],
        reported_area=round(float(row[7]), 4),
        calculated_area_hectares=area_ha,
        calculated_area_acres=area_acres,
        boundary_geojson=GeoJSONPolygon.model_validate(geojson_raw),
        boundary_confirmed=row[10],
        created_at=row[11],
        updated_at=row[12],
    )


def _validate_and_measure_polygon(
    cur: psycopg.Cursor, geojson_str: str
) -> float:
    """Validate GeoJSON polygon in PostGIS and return geodesic area in hectares."""
    cur.execute(
        """
        WITH g AS (
            SELECT ST_SetSRID(ST_GeomFromGeoJSON(%s), 4326) AS geom
        )
        SELECT
            ST_IsValid(geom),
            ST_IsValidReason(geom),
            ST_GeometryType(geom),
            ST_Area(geom::geography) / 10000.0
        FROM g;
        """,
        (geojson_str,),
    )
    row = cur.fetchone()
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Could not parse GeoJSON boundary.",
        )
    is_valid, reason, geom_type, area_ha = row
    if geom_type != "ST_Polygon":
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Boundary geometry must be a Polygon.",
        )
    if not is_valid:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Invalid polygon geometry: {reason}",
        )
    if area_ha is None or float(area_ha) <= 0.0:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Polygon area must be greater than zero.",
        )
    return float(area_ha)


@router.get("", response_model=list[FieldResponse])
def list_fields(
    farmer_id: UUID | None = Query(default=None),
) -> list[FieldResponse]:
    """List registered fields, optionally filtered by farmer_id."""
    settings = get_settings()
    try:
        with psycopg.connect(settings.database_url, connect_timeout=5) as conn:
            with conn.cursor() as cur:
                if farmer_id is not None:
                    cur.execute(
                        f"SELECT {_FIELD_COLUMNS} FROM fields "
                        "WHERE farmer_id = %s ORDER BY created_at DESC;",
                        (str(farmer_id),),
                    )
                else:
                    cur.execute(
                        f"SELECT {_FIELD_COLUMNS} FROM fields ORDER BY created_at DESC;"
                    )
                return [_row_to_field(row) for row in cur.fetchall()]
    except psycopg.Error as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Database error: {exc}",
        ) from exc


@router.post("", response_model=FieldResponse, status_code=status.HTTP_201_CREATED)
def create_field(payload: FieldCreate) -> FieldResponse:
    """Register a new field with farmer ownership and PostGIS polygon validation."""
    settings = get_settings()
    geojson_str = json.dumps(payload.boundary_geojson.model_dump())

    try:
        with psycopg.connect(settings.database_url, connect_timeout=5) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT 1 FROM farmers WHERE id = %s;",
                    (str(payload.farmer_id),),
                )
                if cur.fetchone() is None:
                    raise HTTPException(
                        status_code=status.HTTP_404_NOT_FOUND,
                        detail="Farmer not found.",
                    )

                area_ha = _validate_and_measure_polygon(cur, geojson_str)
                reported_area = (
                    area_ha * ACRES_PER_HECTARE
                    if payload.area_unit == "acres"
                    else area_ha
                )

                cur.execute(
                    f"""
                    INSERT INTO fields (
                        farmer_id, name, crop_name, sowing_date, irrigation_source,
                        area_unit, reported_area, calculated_area_hectares,
                        boundary_geojson, geom, boundary_confirmed
                    )
                    VALUES (
                        %s, %s, %s, %s, %s,
                        %s, %s, %s,
                        %s::jsonb, ST_SetSRID(ST_GeomFromGeoJSON(%s), 4326), %s
                    )
                    RETURNING {_FIELD_COLUMNS};
                    """,
                    (
                        str(payload.farmer_id),
                        payload.name,
                        payload.crop_name,
                        payload.sowing_date,
                        payload.irrigation_source,
                        payload.area_unit,
                        reported_area,
                        area_ha,
                        geojson_str,
                        geojson_str,
                        payload.boundary_confirmed,
                    ),
                )
                row = cur.fetchone()
                conn.commit()
                return _row_to_field(row)
    except HTTPException:
        raise
    except psycopg.Error as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Database error: {exc}",
        ) from exc


@router.get("/{field_id}", response_model=FieldResponse)
def get_field(
    field_id: UUID,
    farmer_id: UUID | None = Query(default=None),
) -> FieldResponse:
    """Retrieve a single field, enforcing ownership if farmer_id is provided."""
    settings = get_settings()
    try:
        with psycopg.connect(settings.database_url, connect_timeout=5) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    f"SELECT {_FIELD_COLUMNS} FROM fields WHERE id = %s;",
                    (str(field_id),),
                )
                row = cur.fetchone()
                if row is None:
                    raise HTTPException(
                        status_code=status.HTTP_404_NOT_FOUND,
                        detail="Field not found.",
                    )
                if farmer_id is not None and str(row[1]) != str(farmer_id):
                    raise HTTPException(
                        status_code=status.HTTP_403_FORBIDDEN,
                        detail="Field does not belong to this farmer.",
                    )
                return _row_to_field(row)
    except HTTPException:
        raise
    except psycopg.Error as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Database error: {exc}",
        ) from exc


@router.patch("/{field_id}", response_model=FieldResponse)
def update_field(field_id: UUID, payload: FieldUpdate) -> FieldResponse:
    """Update a field's metadata or boundary with ownership and confirmation checks."""
    settings = get_settings()
    try:
        with psycopg.connect(settings.database_url, connect_timeout=5) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    f"SELECT {_FIELD_COLUMNS} FROM fields WHERE id = %s;",
                    (str(field_id),),
                )
                existing = cur.fetchone()
                if existing is None:
                    raise HTTPException(
                        status_code=status.HTTP_404_NOT_FOUND,
                        detail="Field not found.",
                    )
                if str(existing[1]) != str(payload.farmer_id):
                    raise HTTPException(
                        status_code=status.HTTP_403_FORBIDDEN,
                        detail="Field does not belong to this farmer.",
                    )

                updates: list[str] = []
                values: list[object] = []

                if payload.name is not None:
                    updates.append("name = %s")
                    values.append(payload.name)
                if payload.crop_name is not None:
                    updates.append("crop_name = %s")
                    values.append(payload.crop_name)
                if payload.sowing_date is not None:
                    updates.append("sowing_date = %s")
                    values.append(payload.sowing_date)
                if payload.irrigation_source is not None:
                    updates.append("irrigation_source = %s")
                    values.append(payload.irrigation_source)

                effective_unit = payload.area_unit or existing[6]
                area_ha = float(existing[8])

                if payload.boundary_geojson is not None:
                    if not payload.boundary_confirmed:
                        raise HTTPException(
                            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail="Explicit farmer confirmation is required before saving an updated boundary.",
                        )
                    geojson_str = json.dumps(payload.boundary_geojson.model_dump())
                    area_ha = _validate_and_measure_polygon(cur, geojson_str)
                    updates.extend(
                        [
                            "boundary_geojson = %s::jsonb",
                            "geom = ST_SetSRID(ST_GeomFromGeoJSON(%s), 4326)",
                            "calculated_area_hectares = %s",
                            "boundary_confirmed = %s",
                        ]
                    )
                    values.extend([geojson_str, geojson_str, area_ha, True])

                if payload.area_unit is not None or payload.boundary_geojson is not None:
                    reported_area = (
                        area_ha * ACRES_PER_HECTARE
                        if effective_unit == "acres"
                        else area_ha
                    )
                    updates.append("area_unit = %s")
                    values.append(effective_unit)
                    updates.append("reported_area = %s")
                    values.append(reported_area)

                if not updates:
                    return _row_to_field(existing)

                updates.append("updated_at = NOW()")
                values.append(str(field_id))

                cur.execute(
                    f"""
                    UPDATE fields
                    SET {', '.join(updates)}
                    WHERE id = %s
                    RETURNING {_FIELD_COLUMNS};
                    """,
                    tuple(values),
                )
                updated_row = cur.fetchone()
                conn.commit()
                return _row_to_field(updated_row)
    except HTTPException:
        raise
    except psycopg.Error as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Database error: {exc}",
        ) from exc


@router.delete("/{field_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_field(
    field_id: UUID,
    farmer_id: UUID = Query(..., description="Owner farmer ID for verification"),
) -> None:
    """Delete a field after verifying farmer ownership."""
    settings = get_settings()
    try:
        with psycopg.connect(settings.database_url, connect_timeout=5) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT farmer_id FROM fields WHERE id = %s;",
                    (str(field_id),),
                )
                row = cur.fetchone()
                if row is None:
                    raise HTTPException(
                        status_code=status.HTTP_404_NOT_FOUND,
                        detail="Field not found.",
                    )
                if str(row[0]) != str(farmer_id):
                    raise HTTPException(
                        status_code=status.HTTP_403_FORBIDDEN,
                        detail="Field does not belong to this farmer.",
                    )
                cur.execute("DELETE FROM fields WHERE id = %s;", (str(field_id),))
                conn.commit()
    except HTTPException:
        raise
    except psycopg.Error as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Database error: {exc}",
        ) from exc
