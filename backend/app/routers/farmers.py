"""Farmer profile CRUD endpoints."""

from uuid import UUID

import psycopg
from fastapi import APIRouter, HTTPException, status

from app.config import get_settings
from app.models import FarmerCreate, FarmerResponse, FarmerUpdate
from app.schema import DEMO_FARMER_ID

router = APIRouter(prefix="/api/farmers", tags=["farmers"])

_FARMER_COLUMNS = (
    "id, name, preferred_language, location, is_demo, created_at, updated_at"
)


def _row_to_farmer(row: tuple) -> FarmerResponse:
    return FarmerResponse(
        id=row[0],
        name=row[1],
        preferred_language=row[2],
        location=row[3],
        is_demo=row[4],
        created_at=row[5],
        updated_at=row[6],
    )


@router.get("", response_model=list[FarmerResponse])
def list_farmers() -> list[FarmerResponse]:
    """Return all registered farmer profiles (demo account first)."""
    settings = get_settings()
    try:
        with psycopg.connect(settings.database_url, connect_timeout=5) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    f"SELECT {_FARMER_COLUMNS} FROM farmers "
                    "ORDER BY is_demo DESC, created_at ASC;"
                )
                return [_row_to_farmer(row) for row in cur.fetchall()]
    except psycopg.Error as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Database error: {exc}",
        ) from exc


@router.get("/demo", response_model=FarmerResponse)
def get_demo_farmer() -> FarmerResponse:
    """Return the built-in demo farmer profile, creating it if absent."""
    settings = get_settings()
    if not settings.demo_mode:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Demo mode is disabled.",
        )
    try:
        with psycopg.connect(settings.database_url, connect_timeout=5) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    f"SELECT {_FARMER_COLUMNS} FROM farmers WHERE id = %s;",
                    (DEMO_FARMER_ID,),
                )
                row = cur.fetchone()
                if row is None:
                    cur.execute(
                        f"""
                        INSERT INTO farmers (id, name, preferred_language, location, is_demo)
                        VALUES (%s, 'Ramesh Kumar (Demo Farmer)', 'Hinglish', 'Karnal, Haryana', TRUE)
                        RETURNING {_FARMER_COLUMNS};
                        """,
                        (DEMO_FARMER_ID,),
                    )
                    row = cur.fetchone()
                    conn.commit()
                return _row_to_farmer(row)
    except psycopg.Error as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Database error: {exc}",
        ) from exc


@router.post("", response_model=FarmerResponse, status_code=status.HTTP_201_CREATED)
def create_farmer(payload: FarmerCreate) -> FarmerResponse:
    """Create a new farmer profile."""
    settings = get_settings()
    try:
        with psycopg.connect(settings.database_url, connect_timeout=5) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    f"""
                    INSERT INTO farmers (name, preferred_language, location, is_demo)
                    VALUES (%s, %s, %s, %s)
                    RETURNING {_FARMER_COLUMNS};
                    """,
                    (
                        payload.name,
                        payload.preferred_language,
                        payload.location,
                        payload.is_demo,
                    ),
                )
                row = cur.fetchone()
                conn.commit()
                return _row_to_farmer(row)
    except psycopg.Error as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Database error: {exc}",
        ) from exc


@router.get("/{farmer_id}", response_model=FarmerResponse)
def get_farmer(farmer_id: UUID) -> FarmerResponse:
    """Fetch a single farmer profile by ID."""
    settings = get_settings()
    try:
        with psycopg.connect(settings.database_url, connect_timeout=5) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    f"SELECT {_FARMER_COLUMNS} FROM farmers WHERE id = %s;",
                    (str(farmer_id),),
                )
                row = cur.fetchone()
                if row is None:
                    raise HTTPException(
                        status_code=status.HTTP_404_NOT_FOUND,
                        detail="Farmer not found.",
                    )
                return _row_to_farmer(row)
    except psycopg.Error as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Database error: {exc}",
        ) from exc


@router.patch("/{farmer_id}", response_model=FarmerResponse)
def update_farmer(farmer_id: UUID, payload: FarmerUpdate) -> FarmerResponse:
    """Update an existing farmer profile."""
    settings = get_settings()
    updates: list[str] = []
    values: list[object] = []

    if payload.name is not None:
        updates.append("name = %s")
        values.append(payload.name)
    if payload.preferred_language is not None:
        updates.append("preferred_language = %s")
        values.append(payload.preferred_language)
    if "location" in payload.model_fields_set:
        updates.append("location = %s")
        values.append(payload.location.strip() if payload.location else None)

    if not updates:
        return get_farmer(farmer_id)

    updates.append("updated_at = NOW()")
    values.append(str(farmer_id))

    try:
        with psycopg.connect(settings.database_url, connect_timeout=5) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    f"""
                    UPDATE farmers
                    SET {', '.join(updates)}
                    WHERE id = %s
                    RETURNING {_FARMER_COLUMNS};
                    """,
                    tuple(values),
                )
                row = cur.fetchone()
                if row is None:
                    raise HTTPException(
                        status_code=status.HTTP_404_NOT_FOUND,
                        detail="Farmer not found.",
                    )
                conn.commit()
                return _row_to_farmer(row)
    except psycopg.Error as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Database error: {exc}",
        ) from exc
