"""Tests for NDVI calculation, validation, Earth Engine status, and observation APIs."""

from datetime import date, datetime, timezone
import math
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app import main
from app.config import Settings, get_settings
from app.routers import observations as obs_router
from app.satellite.earth_engine import (
    EarthEngineUnavailableError,
    _build_ee_credentials,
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


def test_earth_engine_json_and_path_credentials_validation(monkeypatch, tmp_path) -> None:
    # 1. Malformed JSON must be rejected without leaking input
    bad_json_settings = Settings(
        gee_service_account="sa@example.iam.gserviceaccount.com",
        gee_private_key_json="{not-valid-json-secret-123",
        gee_project_id="my-gcp-project",
    )
    bad_status = get_earth_engine_status(bad_json_settings)
    assert bad_status.enabled is False
    assert bad_status.configured is False
    assert "not valid JSON" in bad_status.reason
    assert "secret-123" not in bad_status.reason

    # 2. JSON missing required service-account fields must be rejected
    incomplete_json_settings = Settings(
        gee_service_account="sa@example.iam.gserviceaccount.com",
        gee_private_key_json='{"type": "service_account"}',
        gee_project_id="my-gcp-project",
    )
    incomplete_status = get_earth_engine_status(incomplete_json_settings)
    assert incomplete_status.enabled is False
    assert incomplete_status.configured is False
    assert "missing required service-account fields" in incomplete_status.reason

    # 3. Valid JSON via env var parses via get_settings() and uses key_data without contacting Google
    valid_json = (
        '{"type":"service_account","client_email":"sa@example.iam.gserviceaccount.com",'
        '"private_key":"-----BEGIN PRIVATE KEY-----\\nDUMMY\\n-----END PRIVATE KEY-----\\n"}'
    )
    monkeypatch.setenv("GEE_PROJECT_ID", "medibridge-481722")
    monkeypatch.setenv("GEE_SERVICE_ACCOUNT", "sa@example.iam.gserviceaccount.com")
    monkeypatch.setenv("GEE_PRIVATE_KEY_JSON", valid_json)
    monkeypatch.setenv("GEE_PRIVATE_KEY_PATH", "")
    monkeypatch.setattr("app.satellite.earth_engine.importlib.util.find_spec", lambda _name: object())

    cfg = get_settings()
    ready_status = get_earth_engine_status(cfg)
    assert ready_status.enabled is True
    assert ready_status.configured is True
    assert ready_status.status == "ready"

    captured_calls: list[tuple] = []

    class _FakeEE:
        @staticmethod
        def ServiceAccountCredentials(*args, **kwargs):
            captured_calls.append((args, kwargs))
            return ("creds", args, kwargs)

    _build_ee_credentials(_FakeEE, cfg)
    assert len(captured_calls) == 1
    assert captured_calls[0][0] == ("sa@example.iam.gserviceaccount.com",)
    assert captured_calls[0][1] == {"key_data": valid_json}

    # 4. Local GEE_PRIVATE_KEY_PATH remains supported
    key_file = tmp_path / "dummy-key.json"
    key_file.write_text(valid_json, encoding="utf-8")
    path_cfg = Settings(
        gee_service_account="sa@example.iam.gserviceaccount.com",
        gee_private_key_path=str(key_file),
        gee_project_id="medibridge-481722",
    )
    assert get_earth_engine_status(path_cfg).enabled is True
    _build_ee_credentials(_FakeEE, path_cfg)
    assert captured_calls[1][0] == ("sa@example.iam.gserviceaccount.com", str(key_file))
    assert captured_calls[1][1] == {}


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
        elif "SELECT ST_AsGeoJSON(geom)::json FROM fields WHERE id = %s" in q:
            field = self.state["fields"].get(str(params[0]))
            self._result = (field.get("geom"),) if field else None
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
            elif "FALSE, %s, %s" in q:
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
                    params[8],
                    params[9],
                    now,
                )
                self.state["observations"] = [
                    r
                    for r in self.state["observations"]
                    if not (
                        str(r[1]) == str(params[0])
                        and r[2] == params[1]
                        and r[3] == params[2]
                        and r[9] is False
                    )
                ]
                self.state["observations"].append(row)
                self._result = row
                return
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


def test_fetch_sentinel2_observations_endpoint(monkeypatch) -> None:
    farmer_id = uuid4()
    field_id = uuid4()
    state = {
        "fields": {
            str(field_id): {
                "farmer_id": farmer_id,
                "name": "North canal plot",
                "geom": {
                    "type": "Polygon",
                    "coordinates": [
                        [
                            [76.99, 29.68],
                            [77.00, 29.68],
                            [77.00, 29.69],
                            [76.99, 29.68],
                        ]
                    ],
                },
            }
        },
        "observations": [],
    }
    monkeypatch.setattr(
        obs_router.psycopg,
        "connect",
        lambda *_args, **_kwargs: _ObsFakeConn(state),
    )

    client = TestClient(main.app)

    # 1. Invalid date range -> 422
    bad_dates = client.post(
        f"/api/fields/{field_id}/observations/fetch",
        json={"start_date": "2026-11-20", "end_date": "2026-11-10"},
    )
    assert bad_dates.status_code == 422

    # 2. EarthEngineUnavailableError -> 503
    def _raise_unavailable(*_args, **_kwargs):
        raise obs_router.EarthEngineUnavailableError("GEE disabled")

    monkeypatch.setattr(obs_router, "fetch_sentinel2_observations", _raise_unavailable)
    unavail = client.post(f"/api/fields/{field_id}/observations/fetch", json={})
    assert unavail.status_code == 503

    # 3. No imagery -> 200 with status=no_imagery
    monkeypatch.setattr(
        obs_router, "fetch_sentinel2_observations", lambda *_args, **_kwargs: []
    )
    no_img = client.post(f"/api/fields/{field_id}/observations/fetch", json={})
    assert no_img.status_code == 200
    assert no_img.json()["status"] == "no_imagery"
    assert no_img.json()["saved_count"] == 0

    # 4. Valid mocked Earth Engine response -> persisted with is_demo=False
    monkeypatch.setattr(
        obs_router,
        "fetch_sentinel2_observations",
        lambda *_args, **_kwargs: [
            {
                "observation_date": date(2026, 11, 25),
                "source": "Google Earth Engine (Sentinel-2 SR)",
                "ndvi_avg": 0.6123,
                "ndvi_min": None,
                "ndvi_max": None,
                "cloud_cover_pct": 4.5,
                "data_quality": "Filtered Sentinel-2 SR",
                "is_demo": False,
                "computation_method": "calculated",
                "notes": "Retrieved from COPERNICUS/S2_SR_HARMONIZED (mock-scene).",
            }
        ],
    )
    fetched = client.post(
        f"/api/fields/{field_id}/observations/fetch",
        json={"farmer_id": str(farmer_id)},
    )
    assert fetched.status_code == 200
    body = fetched.json()
    assert body["status"] == "fetched"
    assert body["scenes_found"] == 1
    assert body["saved_count"] == 1
    assert body["acquisition_dates"] == ["2026-11-25"]
    assert body["observations"][0]["is_demo"] is False
    assert body["observations"][0]["ndvi_avg"] == 0.6123
    assert len(state["observations"]) == 1
    assert state["observations"][0][9] is False

    # 5. Ownership mismatch -> 403
    forbidden = client.post(
        f"/api/fields/{field_id}/observations/fetch",
        json={"farmer_id": str(uuid4())},
    )
    assert forbidden.status_code == 403

    # 6. Invalid field geometry -> 422
    bad_geom_field_id = uuid4()
    state["fields"][str(bad_geom_field_id)] = {
        "farmer_id": farmer_id,
        "name": "Invalid Geom Plot",
        "geom": {"type": "Point", "coordinates": [76.99, 29.68]},
    }
    bad_geom = client.post(
        f"/api/fields/{bad_geom_field_id}/observations/fetch",
        json={"farmer_id": str(farmer_id)},
    )
    assert bad_geom.status_code == 422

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
