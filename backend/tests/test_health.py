"""Tests for the AgriWise backend health-check endpoint."""

from fastapi.testclient import TestClient

from app import main


def test_health_check_when_db_connected(monkeypatch) -> None:
    """Health endpoint returns ok when PostgreSQL and PostGIS respond."""
    monkeypatch.setattr(
        main,
        "check_database_health",
        lambda _url: {
            "connected": True,
            "postgres_version": "PostgreSQL 16.4",
            "postgis_version": "3.4 USE_GEOS=1 USE_PROJ=1",
            "error": None,
        },
    )

    client = TestClient(main.app)
    response = client.get("/health")

    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["service"] == "AgriWise API"
    assert payload["demo_mode"] is True
    assert payload["database"]["connected"] is True
    assert payload["database"]["postgis_enabled"] is True
    assert payload["integrations"]["external_apis_connected"] is False


def test_health_check_when_db_unreachable(monkeypatch) -> None:
    """Health endpoint returns degraded status without crashing if DB is down."""
    monkeypatch.setattr(
        main,
        "check_database_health",
        lambda _url: {
            "connected": False,
            "postgres_version": None,
            "postgis_version": None,
            "error": "connection refused",
        },
    )

    client = TestClient(main.app)
    response = client.get("/health")

    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "degraded"
    assert payload["database"]["connected"] is False
    assert payload["database"]["postgis_enabled"] is False
    assert payload["database"]["error"] == "connection refused"
