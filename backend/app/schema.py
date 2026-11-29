"""Idempotent PostgreSQL/PostGIS schema initialization and demo account seeding."""

import logging

import psycopg
from psycopg import sql

logger = logging.getLogger("agriwise.schema")

DEMO_FARMER_ID = "00000000-0000-0000-0000-000000000001"
DEMO_FIELD_ID = "4b257622-e7aa-4e9c-a454-77d4cb51b83e"
DEMO_FIELD_GEOJSON = (
    '{"type": "Polygon", "coordinates": [[[76.984119, 29.686711], '
    '[76.987553, 29.684026], [76.984463, 29.681938], '
    '[76.980858, 29.682833], [76.981373, 29.68686], [76.984119, 29.686711]]]}'
)


class SchemaInitializationError(RuntimeError):
    """Raised when required extensions or schema statements fail to initialize."""


SCHEMA_STATEMENTS = (
    """
    CREATE TABLE IF NOT EXISTS farmers (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name VARCHAR(120) NOT NULL,
        preferred_language VARCHAR(20) NOT NULL
            CHECK (preferred_language IN ('Hindi', 'Hinglish', 'English')),
        location VARCHAR(200),
        is_demo BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    """,
    """
    CREATE TABLE IF NOT EXISTS fields (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        farmer_id UUID NOT NULL REFERENCES farmers(id) ON DELETE CASCADE,
        name VARCHAR(150) NOT NULL,
        crop_name VARCHAR(100) NOT NULL,
        sowing_date DATE NOT NULL,
        irrigation_source VARCHAR(100) NOT NULL,
        area_unit VARCHAR(10) NOT NULL DEFAULT 'hectares'
            CHECK (area_unit IN ('acres', 'hectares')),
        reported_area DOUBLE PRECISION NOT NULL,
        calculated_area_hectares DOUBLE PRECISION NOT NULL,
        boundary_geojson JSONB NOT NULL,
        geom geometry(Polygon, 4326) NOT NULL,
        boundary_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    """,
    "CREATE INDEX IF NOT EXISTS idx_fields_farmer_id ON fields(farmer_id);",
    "CREATE INDEX IF NOT EXISTS idx_fields_geom ON fields USING GIST (geom);",
    """
    CREATE TABLE IF NOT EXISTS field_observations (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        field_id UUID NOT NULL REFERENCES fields(id) ON DELETE CASCADE,
        observation_date DATE NOT NULL,
        source VARCHAR(120) NOT NULL,
        ndvi_avg DOUBLE PRECISION,
        ndvi_min DOUBLE PRECISION,
        ndvi_max DOUBLE PRECISION,
        cloud_cover_pct DOUBLE PRECISION,
        data_quality VARCHAR(60),
        is_demo BOOLEAN NOT NULL DEFAULT TRUE,
        computation_method VARCHAR(32) NOT NULL DEFAULT 'demo_seed'
            CHECK (computation_method IN ('demo_seed', 'calculated')),
        notes TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (field_id, observation_date, source, is_demo)
    );
    """,
    "CREATE INDEX IF NOT EXISTS idx_field_observations_field_date ON field_observations(field_id, observation_date DESC);",
    """
    CREATE TABLE IF NOT EXISTS assistant_interactions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        farmer_id UUID NOT NULL REFERENCES farmers(id) ON DELETE CASCADE,
        field_id UUID REFERENCES fields(id) ON DELETE SET NULL,
        language VARCHAR(20) NOT NULL CHECK (language IN ('Hindi', 'Hinglish', 'English')),
        question_text TEXT NOT NULL,
        answer_text TEXT NOT NULL,
        is_demo_context BOOLEAN NOT NULL DEFAULT TRUE,
        model_name VARCHAR(120) NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    """,
    "CREATE INDEX IF NOT EXISTS idx_assistant_interactions_farmer ON assistant_interactions(farmer_id, created_at DESC);",
    f"""
    INSERT INTO farmers (id, name, preferred_language, location, is_demo)
    VALUES (
        '{DEMO_FARMER_ID}',
        'Ramesh Kumar (Demo Farmer)',
        'Hinglish',
        'Karnal, Haryana',
        TRUE
    )
    ON CONFLICT (id) DO NOTHING;
    """,
    f"""
    INSERT INTO fields (
        id, farmer_id, name, crop_name, sowing_date, irrigation_source,
        area_unit, reported_area, calculated_area_hectares,
        boundary_geojson, geom, boundary_confirmed
    )
    VALUES (
        '{DEMO_FIELD_ID}',
        '{DEMO_FARMER_ID}',
        'North canal plot',
        'wheat',
        '2026-11-01',
        'Canal',
        'acres',
        57.6636892511991,
        23.3356671185493,
        '{DEMO_FIELD_GEOJSON}'::jsonb,
        ST_SetSRID(ST_GeomFromGeoJSON('{DEMO_FIELD_GEOJSON}'), 4326),
        TRUE
    )
    ON CONFLICT (id) DO NOTHING;
    """,
)


def _ensure_postgis_available(cur: psycopg.Cursor) -> None:
    """Verify PostGIS is enabled (including Supabase's extensions schema) or create it."""
    cur.execute(
        "SELECT extnamespace::regnamespace::text FROM pg_extension WHERE extname = 'postgis';"
    )
    row = cur.fetchone()
    if row is None:
        logger.info("PostGIS extension not found; attempting CREATE EXTENSION postgis.")
        try:
            cur.execute("CREATE EXTENSION IF NOT EXISTS postgis;")
        except psycopg.Error as exc:
            raise SchemaInitializationError(
                "PostGIS extension is not installed and could not be created automatically. "
                "Enable PostGIS in your database (e.g. Supabase Dashboard -> Database -> Extensions)."
            ) from exc
        return

    ext_schema = row[0]
    cur.execute("SELECT current_schemas(false);")
    schemas_row = cur.fetchone()
    active_schemas = list(schemas_row[0]) if schemas_row and schemas_row[0] else []
    if ext_schema and ext_schema not in active_schemas:
        logger.info(
            "Adding PostGIS schema '%s' to session search_path.", ext_schema
        )
        cur.execute(
            sql.SQL("SET search_path TO {}, public;").format(
                sql.Identifier(ext_schema)
            )
        )


def ensure_schema(database_url: str) -> None:
    """Create required tables, spatial indexes, and demo farmer if missing."""
    try:
        with psycopg.connect(database_url, connect_timeout=5) as conn:
            with conn.cursor() as cur:
                _ensure_postgis_available(cur)
                for stmt in SCHEMA_STATEMENTS:
                    cur.execute(stmt)
            conn.commit()
    except SchemaInitializationError:
        raise
    except psycopg.Error as exc:
        raise SchemaInitializationError(
            f"Database schema initialization failed: {exc}"
        ) from exc
