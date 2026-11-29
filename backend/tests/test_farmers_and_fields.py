"""Tests for farmer profiles and field CRUD validation and retrieval."""

from datetime import date, datetime, timezone
from uuid import uuid4

from fastapi.testclient import TestClient

from app import main
from app.routers import farmers as farmers_router
from app.routers import fields as fields_router

VALID_POLYGON = {
    "type": "Polygon",
    "coordinates": [
        [
            [76.985, 29.685],
            [76.989, 29.685],
            [76.989, 29.689],
            [76.985, 29.689],
            [76.985, 29.685],
        ]
    ],
}


class _FakeCursor:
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

        if "INSERT INTO farmers" in q:
            farmer_id = uuid4()
            now = datetime.now(timezone.utc)
            row = (farmer_id, params[0], params[1], params[2], params[3], now, now)
            self.state["farmers"][str(farmer_id)] = row
            self._result = row
        elif "FROM farmers WHERE id = %s" in q:
            self._result = self.state["farmers"].get(str(params[0]))
        elif "SELECT 1 FROM farmers WHERE id = %s" in q:
            self._result = (1,) if str(params[0]) in self.state["farmers"] else None
        elif "FROM farmers ORDER BY" in q:
            self._rows = list(self.state["farmers"].values())
        elif "ST_IsValid(geom)" in q:
            self._result = (True, "Valid Geometry", "ST_Polygon", 15.25)
        elif "INSERT INTO fields" in q:
            field_id = uuid4()
            now = datetime.now(timezone.utc)
            row = (
                field_id,
                params[0],
                params[1],
                params[2],
                params[3],
                params[4],
                params[5],
                params[6],
                params[7],
                params[8],
                params[10],
                now,
                now,
            )
            self.state["fields"][str(field_id)] = row
            self._result = row
        elif "FROM fields WHERE farmer_id = %s" in q:
            self._rows = [
                r for r in self.state["fields"].values() if str(r[1]) == str(params[0])
            ]
        elif "SELECT farmer_id FROM fields WHERE id = %s" in q:
            row = self.state["fields"].get(str(params[0]))
            self._result = (row[1],) if row else None
        elif "FROM fields WHERE id = %s" in q:
            self._result = self.state["fields"].get(str(params[0]))
        elif "DELETE FROM fields WHERE id = %s" in q:
            self.state["fields"].pop(str(params[0]), None)

    def fetchone(self):
        return self._result

    def fetchall(self):
        return self._rows


class _FakeConn:
    def __init__(self, state: dict):
        self.state = state

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def cursor(self):
        return _FakeCursor(self.state)

    def commit(self):
        pass


def _install_fake_db(monkeypatch):
    state = {"farmers": {}, "fields": {}}
    fake_connect = lambda *_args, **_kwargs: _FakeConn(state)
    monkeypatch.setattr(farmers_router.psycopg, "connect", fake_connect)
    monkeypatch.setattr(fields_router.psycopg, "connect", fake_connect)
    return state


def test_create_farmer_and_field_lifecycle(monkeypatch) -> None:
    _install_fake_db(monkeypatch)
    client = TestClient(main.app)

    farmer_res = client.post(
        "/api/farmers",
        json={
            "name": "Sita Devi",
            "preferred_language": "Hindi",
            "location": "Panipat, Haryana",
        },
    )
    assert farmer_res.status_code == 201
    farmer = farmer_res.json()
    assert farmer["preferred_language"] == "Hindi"

    field_res = client.post(
        "/api/fields",
        json={
            "farmer_id": farmer["id"],
            "name": "East Canal Plot",
            "crop_name": "Wheat",
            "sowing_date": date(2026, 11, 10).isoformat(),
            "irrigation_source": "Canal",
            "area_unit": "acres",
            "boundary_geojson": VALID_POLYGON,
            "boundary_confirmed": True,
        },
    )
    assert field_res.status_code == 201
    field = field_res.json()
    assert field["name"] == "East Canal Plot"
    assert field["area_unit"] == "acres"
    assert field["calculated_area_hectares"] == 15.25
    assert field["boundary_confirmed"] is True

    list_res = client.get(f"/api/fields?farmer_id={farmer['id']}")
    assert list_res.status_code == 200
    assert len(list_res.json()) == 1

    # Ownership check: another farmer cannot read or delete this field
    other_farmer_id = str(uuid4())
    forbidden_get = client.get(
        f"/api/fields/{field['id']}?farmer_id={other_farmer_id}"
    )
    assert forbidden_get.status_code == 403

    forbidden_del = client.delete(
        f"/api/fields/{field['id']}?farmer_id={other_farmer_id}"
    )
    assert forbidden_del.status_code == 403

    ok_del = client.delete(
        f"/api/fields/{field['id']}?farmer_id={farmer['id']}"
    )
    assert ok_del.status_code == 204


def test_field_validation_rejects_unconfirmed_and_invalid_polygon(monkeypatch) -> None:
    _install_fake_db(monkeypatch)
    client = TestClient(main.app)
    farmer_id = str(uuid4())

    # Unconfirmed boundary must be rejected
    res_unconfirmed = client.post(
        "/api/fields",
        json={
            "farmer_id": farmer_id,
            "name": "Plot A",
            "crop_name": "Rice",
            "sowing_date": "2026-07-01",
            "irrigation_source": "Tubewell",
            "area_unit": "hectares",
            "boundary_geojson": VALID_POLYGON,
            "boundary_confirmed": False,
        },
    )
    assert res_unconfirmed.status_code == 422

    # Unclosed polygon must be rejected
    res_unclosed = client.post(
        "/api/fields",
        json={
            "farmer_id": farmer_id,
            "name": "Plot B",
            "crop_name": "Rice",
            "sowing_date": "2026-07-01",
            "irrigation_source": "Tubewell",
            "area_unit": "hectares",
            "boundary_geojson": {
                "type": "Polygon",
                "coordinates": [[[76.98, 29.68], [76.99, 29.68], [76.99, 29.69], [76.98, 29.69]]],
            },
            "boundary_confirmed": True,
        },
    )
    assert res_unclosed.status_code == 422


def test_farmer_validation_rejects_unsupported_language(monkeypatch) -> None:
    _install_fake_db(monkeypatch)
    client = TestClient(main.app)
    res = client.post(
        "/api/farmers",
        json={"name": "Test", "preferred_language": "French"},
    )
    assert res.status_code == 422
