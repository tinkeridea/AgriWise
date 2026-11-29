"""Tests for NDVI calculation, validation, Earth Engine status, and observation APIs."""

from datetime import date, datetime, timezone
import math
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app import main
from app.config import Settings
from app.routers import observations as obs_router
from app.satellite.earth_engine import (
    EarthEngineUnavailableError,
    fetch_sentinel2_observations,
    get_earth_engine_status,
)
from app.satellite.ndvi import (
    NDVIValidationError,
    calculate_ndvi,
    summarize_ndvi_samples,
)


def test_ndvi_calculation_and_validation() -> None:
    assert calculate_ndvi(0.8, 0.2) == 0.6
    assert calculate_ndvi(0.2, 0.8) == -0.6

    summary = summarize_ndvi_samples([(0.8, 0.2), (0.6, 0.2)])
    assert summary.ndvi_min == 0.5
    assert summary.ndvi_max == 0.6
    assert summary.ndvi_avg == 0.55
    assert summary.sample_count == 2

    with pytest.raises(NDVIValidationError):
        calculate_ndvi(None, 0.2)
    with pytest.raises(NDVIValidationError):
        calculate_ndvi(0.5, None)
    with pytest.raises(NDVIValidationError):
        calculate_ndvi(0.0, 0.0)
    with pytest.raises(NDVIValidationError):
        calculate_ndvi(-0.1, 0.2)
    with pytest.raises(NDVIValidationError):
        calculate_ndvi(math.nan, 0.2)
    with pytest.raises(NDVIValidationError):
        calculate_ndvi(True, 0.2)
    with pytest.raises(NDVIValidationError):
        summarize_ndvi_samples([])


def test_earth_engine_disabled_without_credentials() -> None:
    settings = Settings(
        gee_service_account="",
        gee_private_key_path="",
        gee_project_id="",
    )
    status = get_earth_engine_status(settings)
    assert status.enabled is False
    assert status.configured is False
    assert status.status == "disabled"

    with pytest.raises(EarthEngineUnavailableError):
        fetch_sentinel2_observations(
            {"type": "Polygon", "coordinates": [[[76.9, 29.6], [76.91, 29.6], [76.91, 29.61], [76.9, 29.6]]]},
            date(2026, 10, 1),
            date(2026, 11, 1),
            settings=settings,
        )


class _ObsFakeCursor:
    def __init__(self, state: dict):
        self.state = state
        self._result = None
        self._rows: list = []

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def execute(self, query: str, params=None):
        q = " ".join(query.split())
        self._result = None
        self._rows = []

        if "SELECT farmer_id, name FROM fields WHERE id = %s" in q:
            field = self.state["fields"].get(str(params[0]))
            self._result = (field["farmer_id"], field["name"]) if field else None
        elif "FROM field_observations WHERE field_id = %s" in q:
            items = [
                r for r in self.state["observations"] if str(r[1]) == str(params[0])
            ]
            reverse = "DESC" in q
            items.sort(key=lambda r: r[2], reverse=reverse)
            self._rows = items
        elif "INSERT INTO field_observations" in q:
            obs_id = uuid4()
            now = datetime.now(timezone.utc)
            if "FALSE, 'calculated'" in q:
                row = (
                    obs_id,
                    params[0],
                    params[1],
                    params[2],
                    params[3],
                    params[4],
                    params[5],
                    params[6],
                    params[7],
                    False,
                    "calculated",
                    params[8],
                    now,
                )
            else:
                row = (
                    obs_id,
                    params[0],
                    params[1],
                    params[2],
                    params[3],
                    params[4],
                    params[5],
                    params[6],
                    params[7],
                    params[8],
                    params[9],
                    params[10],
                    now,
                )
            # Replace on (field_id, observation_date, source, is_demo)
            self.state["observations"] = [
                existing
                for existing in self.state["observations"]
                if not (
                    str(existing[1]) == str(row[1])
                    and existing[2] == row[2]
                    and existing[3] == row[3]
                    and existing[9] == row[9]
                )
            ]
            self.state["observations"].append(row)
            self._result = row

    def fetchone(self):
        return self._result

    def fetchall(self):
        return self._rows


class _ObsFakeConn:
    def __init__(self, state: dict):
        self.state = state

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def cursor(self):
        return _ObsFakeCursor(self.state)

    def commit(self):
        pass


def test_observation_endpoints_demo_real_and_unavailable(monkeypatch) -> None:
    farmer_id = uuid4()
    field_id = uuid4()
    state = {
        "fields": {
            str(field_id): {"farmer_id": farmer_id, "name": "North Ridge Plot"}
        },
        "observations": [],
    }
    monkeypatch.setattr(
        obs_router.psycopg,
        "connect",
        lambda *_args, **_kwargs: _ObsFakeConn(state),
    )

    client = TestClient(main.app)

    # 1. Provider status reports disabled
    status_res = client.get("/api/satellite/status")
    assert status_res.status_code == 200
    assert status_res.json()["enabled"] is False

    # 2. When DEMO_MODE=false and no observations exist -> clear 404
    monkeypatch.setenv("DEMO_MODE", "false")
    unavail_res = client.get(
        f"/api/fields/{field_id}/observations?farmer_id={farmer_id}"
    )
    assert unavail_res.status_code == 404

    # 3. Ownership check -> 403
    monkeypatch.setenv("DEMO_MODE", "true")
    forbidden_res = client.get(
        f"/api/fields/{field_id}/observations?farmer_id={uuid4()}"
    )
    assert forbidden_res.status_code == 403

    # 4. In demo mode, observations are seeded and labelled DEMO DATA
    obs_res = client.get(
        f"/api/fields/{field_id}/observations?farmer_id={farmer_id}"
    )
    assert obs_res.status_code == 200
    payload = obs_res.json()
    assert payload["is_demo"] is True
    assert payload["data_mode"] == "demo"
    assert len(payload["observations"]) == 5
    assert payload["latest_observation"]["ndvi_avg"] is not None
    assert "does not independently diagnose" in payload["safety_disclaimer"]

    # 5. Latest & ascending history endpoints
    latest_res = client.get(
        f"/api/fields/{field_id}/observations/latest?farmer_id={farmer_id}"
    )
    assert latest_res.status_code == 200
    assert latest_res.json()["is_demo"] is True

    history_res = client.get(
        f"/api/fields/{field_id}/observations/history?farmer_id={farmer_id}&order=asc"
    )
    assert history_res.status_code == 200
    dates = [item["observation_date"] for item in history_res.json()]
    assert dates == sorted(dates)

    # 6. Calculated NDVI rejects invalid (zero denominator) input
    bad_ndvi = client.post(
        f"/api/fields/{field_id}/observations/ndvi",
        json={
            "farmer_id": str(farmer_id),
            "observation_date": "2026-11-28",
            "nir": 0.0,
            "red": 0.0,
        },
    )
    assert bad_ndvi.status_code == 422

    # 7. Calculated NDVI accepts valid band inputs and marks is_demo=False
    good_ndvi = client.post(
        f"/api/fields/{field_id}/observations/ndvi",
        json={
            "farmer_id": str(farmer_id),
            "observation_date": "2026-11-28",
            "nir": 0.75,
            "red": 0.25,
            "cloud_cover_pct": 4.0,
        },
    )
    assert good_ndvi.status_code == 201
    calc_body = good_ndvi.json()
    assert calc_body["ndvi_avg"] == 0.5
    assert calc_body["is_demo"] is False
    assert calc_body["computation_method"] == "calculated"
