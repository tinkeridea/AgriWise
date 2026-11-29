DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'postgis') THEN
        CREATE EXTENSION postgis;
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS farmers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(120) NOT NULL,
    preferred_language VARCHAR(20) NOT NULL CHECK (preferred_language IN ('Hindi', 'Hinglish', 'English')),
    location VARCHAR(200),
    is_demo BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS fields (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farmer_id UUID NOT NULL REFERENCES farmers(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    crop_name VARCHAR(100) NOT NULL,
    sowing_date DATE NOT NULL,
    irrigation_source VARCHAR(100) NOT NULL,
    area_unit VARCHAR(10) NOT NULL DEFAULT 'hectares' CHECK (area_unit IN ('acres', 'hectares')),
    reported_area DOUBLE PRECISION NOT NULL,
    calculated_area_hectares DOUBLE PRECISION NOT NULL,
    boundary_geojson JSONB NOT NULL,
    geom geometry(Polygon, 4326) NOT NULL,
    boundary_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fields_farmer_id ON fields(farmer_id);
CREATE INDEX IF NOT EXISTS idx_fields_geom ON fields USING GIST (geom);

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

CREATE INDEX IF NOT EXISTS idx_field_observations_field_date
    ON field_observations(field_id, observation_date DESC);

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

CREATE INDEX IF NOT EXISTS idx_assistant_interactions_farmer
    ON assistant_interactions(farmer_id, created_at DESC);

INSERT INTO farmers (id, name, preferred_language, location, is_demo)
VALUES (
    '00000000-0000-0000-0000-000000000001',
    'Ramesh Kumar (Demo Farmer)',
    'Hinglish',
    'Karnal, Haryana',
    TRUE
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO fields (
    id,
    farmer_id,
    name,
    crop_name,
    sowing_date,
    irrigation_source,
    area_unit,
    reported_area,
    calculated_area_hectares,
    boundary_geojson,
    geom,
    boundary_confirmed
)
VALUES (
    '4b257622-e7aa-4e9c-a454-77d4cb51b83e',
    '00000000-0000-0000-0000-000000000001',
    'North canal plot',
    'wheat',
    '2026-11-01',
    'Canal',
    'acres',
    57.6636892511991,
    23.3356671185493,
    '{"type": "Polygon", "coordinates": [[[76.984119, 29.686711], [76.987553, 29.684026], [76.984463, 29.681938], [76.980858, 29.682833], [76.981373, 29.68686], [76.984119, 29.686711]]]}'::jsonb,
    ST_SetSRID(
        ST_GeomFromGeoJSON('{"type": "Polygon", "coordinates": [[[76.984119, 29.686711], [76.987553, 29.684026], [76.984463, 29.681938], [76.980858, 29.682833], [76.981373, 29.68686], [76.984119, 29.686711]]]}'),
        4326
    ),
    TRUE
)
ON CONFLICT (id) DO NOTHING;
