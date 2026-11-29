"""Database and PostGIS connectivity checks."""

from typing import Any

import psycopg


def check_database_health(database_url: str) -> dict[str, Any]:
    """Verify PostgreSQL connectivity and PostGIS extension availability."""
    try:
        with psycopg.connect(database_url, connect_timeout=3) as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT version();")
                pg_row = cur.fetchone()
                cur.execute("SELECT PostGIS_Version();")
                postgis_row = cur.fetchone()
        return {
            "connected": True,
            "postgres_version": pg_row[0] if pg_row else None,
            "postgis_version": postgis_row[0] if postgis_row else None,
            "error": None,
        }
    except Exception as exc:  # noqa: BLE001 - health check must surface failure cleanly
        return {
            "connected": False,
            "postgres_version": None,
            "postgis_version": None,
            "error": str(exc),
        }
