"""Separated demo observation provider used only when DEMO_MODE is enabled."""

from datetime import date, timedelta
from uuid import UUID

import psycopg

DEMO_SOURCE_LABEL = "DEMO DATA — Simulated Sentinel-2"


def build_demo_observations(reference_date: date | None = None) -> list[dict]:
    """Build deterministic, clearly-labelled illustrative demo observations."""
    ref = reference_date or date.today()
    return [
        {
            "observation_date": ref - timedelta(days=35),
            "source": DEMO_SOURCE_LABEL,
            "ndvi_avg": 0.24,
            "ndvi_min": 0.16,
            "ndvi_max": 0.31,
            "cloud_cover_pct": 8.0,
            "data_quality": "Good (Demo)",
            "is_demo": True,
            "computation_method": "demo_seed",
            "notes": "DEMO DATA: Illustrative sample observation only; not a real satellite measurement.",
        },
        {
            "observation_date": ref - timedelta(days=25),
            "source": DEMO_SOURCE_LABEL,
            "ndvi_avg": 0.38,
            "ndvi_min": 0.29,
            "ndvi_max": 0.46,
            "cloud_cover_pct": 12.5,
            "data_quality": "Good (Demo)",
            "is_demo": True,
            "computation_method": "demo_seed",
            "notes": "DEMO DATA: Illustrative sample observation only; not a real satellite measurement.",
        },
        {
            "observation_date": ref - timedelta(days=18),
            "source": DEMO_SOURCE_LABEL,
            "ndvi_avg": None,
            "ndvi_min": None,
            "ndvi_max": None,
            "cloud_cover_pct": 81.0,
            "data_quality": "Unavailable — High Cloud Cover (Demo)",
            "is_demo": True,
            "computation_method": "demo_seed",
            "notes": "DEMO DATA: Illustrative cloud-masked pass; NDVI omitted when optical data is unavailable.",
        },
        {
            "observation_date": ref - timedelta(days=11),
            "source": DEMO_SOURCE_LABEL,
            "ndvi_avg": 0.51,
            "ndvi_min": 0.41,
            "ndvi_max": 0.60,
            "cloud_cover_pct": 6.0,
            "data_quality": "Good (Demo)",
            "is_demo": True,
            "computation_method": "demo_seed",
            "notes": "DEMO DATA: Illustrative sample observation only; not a real satellite measurement.",
        },
        {
            "observation_date": ref - timedelta(days=4),
            "source": DEMO_SOURCE_LABEL,
            "ndvi_avg": 0.58,
            "ndvi_min": 0.47,
            "ndvi_max": 0.67,
            "cloud_cover_pct": 9.2,
            "data_quality": "Good (Demo)",
            "is_demo": True,
            "computation_method": "demo_seed",
            "notes": "DEMO DATA: Illustrative sample observation only; not a real satellite measurement.",
        },
    ]


def seed_demo_observations(cur: psycopg.Cursor, field_id: UUID) -> None:
    """Persist illustrative demo observations for a field when none exist."""
    for item in build_demo_observations():
        cur.execute(
            """
            INSERT INTO field_observations (
                field_id, observation_date, source,
                ndvi_avg, ndvi_min, ndvi_max,
                cloud_cover_pct, data_quality, is_demo,
                computation_method, notes
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            ON CONFLICT (field_id, observation_date, source, is_demo) DO NOTHING;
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
                item["is_demo"],
                item["computation_method"],
                item["notes"],
            ),
        )
