from datetime import date, datetime, timezone
from uuid import uuid4

from fastapi.testclient import TestClient

from app import main
from app.models import FieldObservationResponse
from app.routers import observations as obs_router
from app.satellite.report import build_field_intelligence_report
from tests.test_observations import _ObsFakeConn


def _make_obs(
    field_id,
    obs_date: date,
    ndvi_avg: float | None,
    *,
    is_demo: bool,
    cloud_cover_pct: float | None = 5.0,
) -> FieldObservationResponse:
    return FieldObservationResponse(
        id=uuid4(),
        field_id=field_id,
        observation_date=obs_date,
        source=(
            "DEMO DATA — Simulated Sentinel-2"
            if is_demo
            else "Google Earth Engine (Sentinel-2 SR)"
        ),
        ndvi_avg=ndvi_avg,
        ndvi_min=None,
        ndvi_max=None,
        cloud_cover_pct=cloud_cover_pct,
        data_quality="Filtered Sentinel-2 SR" if not is_demo else "Good (Demo)",
        condition_summary="Summary",
        is_demo=is_demo,
        computation_method="demo_seed" if is_demo else "calculated",
        notes=None,
        created_at=datetime.now(timezone.utc),
    )


def test_report_prefers_real_over_demo_and_never_mixes_comparison() -> None:
    field_id = uuid4()
    observations = [
        _make_obs(field_id, date(2026, 11, 25), 0.58, is_demo=True),
        _make_obs(field_id, date(2026, 11, 24), 0.1881, is_demo=False, cloud_cover_pct=0.0005),
        _make_obs(field_id, date(2026, 11, 11), 0.1976, is_demo=False, cloud_cover_pct=0.0002),
    ]

    report = build_field_intelligence_report(field_id, "North canal plot", observations)

    assert report.data_mode == "real"
    assert report.is_demo is False
    assert report.sufficient_data is True
    assert report.valid_real_observations_count == 2
    assert report.valid_demo_observations_count == 1
    assert report.latest_observation_date == date(2026, 11, 24)
    assert report.previous_observation_date == date(2026, 11, 11)
    assert report.latest_ndvi == 0.1881
    assert report.previous_ndvi == 0.1976
    assert report.ndvi_change_abs == round(0.1881 - 0.1976, 4)
    expected_pct = round(((0.1881 - 0.1976) / 0.1976) * 100.0, 2)
    assert report.ndvi_change_pct == expected_pct
    assert report.source == "Google Earth Engine (Sentinel-2 SR)"
    assert report.computation_method == "calculated"
    assert report.cloud_cover_pct == 0.0005
    assert "does not prove crop health" in report.interpretation


def test_report_handles_missing_ndvi_cloud_and_zero_denominator() -> None:
    field_id = uuid4()
    observations = [
        _make_obs(field_id, date(2026, 11, 24), None, is_demo=False, cloud_cover_pct=None),
        _make_obs(field_id, date(2026, 11, 20), 0.25, is_demo=False, cloud_cover_pct=None),
        _make_obs(field_id, date(2026, 11, 10), 0.0, is_demo=False, cloud_cover_pct=1.2),
    ]

    report = build_field_intelligence_report(field_id, "Test Plot", observations)

    assert report.data_mode == "real"
    assert report.valid_real_observations_count == 2
    assert report.latest_observation_date == date(2026, 11, 20)
    assert report.latest_ndvi == 0.25
    assert report.cloud_cover_pct is None
    assert report.previous_ndvi == 0.0
    assert report.ndvi_change_abs == 0.25
    assert report.ndvi_change_pct is None


def test_report_empty_history_and_demo_fallback() -> None:
    field_id = uuid4()

    empty_report = build_field_intelligence_report(field_id, "Empty Plot", [])
    assert empty_report.data_mode == "unavailable"
    assert empty_report.is_demo is False
    assert empty_report.sufficient_data is False
    assert empty_report.valid_real_observations_count == 0
    assert empty_report.latest_ndvi is None
    assert "Insufficient valid NDVI observation data" in empty_report.interpretation

    demo_only = build_field_intelligence_report(
        field_id,
        "Demo Plot",
        [
            _make_obs(field_id, date(2026, 11, 25), 0.58, is_demo=True),
            _make_obs(field_id, date(2026, 11, 18), 0.51, is_demo=True),
        ],
    )
    assert demo_only.data_mode == "demo"
    assert demo_only.is_demo is True
    assert demo_only.ndvi_change_abs == 0.07


def test_report_endpoint_enforces_ownership_and_returns_real_data(monkeypatch) -> None:
    farmer_id = uuid4()
    field_id = uuid4()
    now = datetime.now(timezone.utc)
    state = {
        "fields": {
            str(field_id): {"farmer_id": farmer_id, "name": "North canal plot"}
        },
        "observations": [
            (
                uuid4(),
                field_id,
                date(2026, 11, 25),
                "DEMO DATA — Simulated Sentinel-2",
                0.58,
                0.47,
                0.67,
                9.2,
                "Good (Demo)",
                True,
                "demo_seed",
                None,
                now,
            ),
            (
                uuid4(),
                field_id,
                date(2026, 11, 24),
                "Google Earth Engine (Sentinel-2 SR)",
                0.1881,
                None,
                None,
                0.0005,
                "Filtered Sentinel-2 SR",
                False,
                "calculated",
                None,
                now,
            ),
            (
                uuid4(),
                field_id,
                date(2026, 11, 11),
                "Google Earth Engine (Sentinel-2 SR)",
                0.1976,
                None,
                None,
                0.0002,
                "Filtered Sentinel-2 SR",
                False,
                "calculated",
                None,
                now,
            ),
        ],
    }
    monkeypatch.setattr(
        obs_router.psycopg,
        "connect",
        lambda *_args, **_kwargs: _ObsFakeConn(state),
    )

    client = TestClient(main.app)

    # 1. Ownership mismatch -> 403
    forbidden = client.get(
        f"/api/fields/{field_id}/report?farmer_id={uuid4()}"
    )
    assert forbidden.status_code == 403

    # 2. Unknown field -> 404
    missing = client.get(
        f"/api/fields/{uuid4()}/report?farmer_id={farmer_id}"
    )
    assert missing.status_code == 404

    # 3. Authorized request -> real report
    res = client.get(
        f"/api/fields/{field_id}/report?farmer_id={farmer_id}"
    )
    assert res.status_code == 200
    body = res.json()
    assert body["data_mode"] == "real"
    assert body["is_demo"] is False
    assert body["latest_ndvi"] == 0.1881
    assert body["previous_ndvi"] == 0.1976
    assert body["valid_real_observations_count"] == 2
