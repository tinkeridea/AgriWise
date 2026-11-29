"""Idempotent PostgreSQL/PostGIS schema initialization and demo account seeding."""

import psycopg

DEMO_FARMER_ID = "00000000-0000-0000-0000-000000000001"

SCHEMA_STATEMENTS = (
    "CREATE EXTENSION IF NOT EXISTS postgis;",
    "CREATE EXTENSION IF NOT EXISTS pgcrypto;",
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
)


def ensure_schema(database_url: str) -> None:
    """Create required tables, spatial indexes, and demo farmer if missing."""
    with psycopg.connect(database_url, connect_timeout=5) as conn:
        with conn.cursor() as cur:
            for stmt in SCHEMA_STATEMENTS:
                cur.execute(stmt)
        conn.commit()
