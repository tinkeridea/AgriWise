import assert from "node:assert/strict";
import test from "node:test";
import type { FieldObservation } from "./api";
import { selectPrimaryObservation } from "./observationSelection";

function makeObs(
  overrides: Partial<FieldObservation> & {
    id: string;
    observation_date: string;
    is_demo: boolean;
    ndvi_avg: number | null;
  }
): FieldObservation {
  return {
    field_id: "4b257622-e7aa-4e9c-a454-77d4cb51b83e",
    source: overrides.is_demo ? "Demo Seed" : "Google Earth Engine (Sentinel-2 SR)",
    ndvi_min: null,
    ndvi_max: null,
    cloud_cover_pct: 5,
    data_quality: "Filtered Sentinel-2 SR",
    condition_summary: "Moderate",
    computation_method: overrides.is_demo ? "demo_seed" : "calculated",
    notes: null,
    created_at: "2026-11-25T00:00:00Z",
    ...overrides,
  };
}

test("prefers newest real observation over newer demo observation", () => {
  const obs = [
    makeObs({ id: "demo-1", observation_date: "2026-11-25", is_demo: true, ndvi_avg: 0.58 }),
    makeObs({ id: "real-1", observation_date: "2026-11-24", is_demo: false, ndvi_avg: 0.1881 }),
    makeObs({ id: "real-2", observation_date: "2026-11-11", is_demo: false, ndvi_avg: 0.1976 }),
  ];

  const selected = selectPrimaryObservation(obs);
  assert.equal(selected.hasRealObservations, true);
  assert.equal(selected.latest?.id, "real-1");
  assert.equal(selected.previous?.id, "real-2");
  assert.equal(selected.latest?.is_demo, false);
  assert.equal(selected.previous?.is_demo, false);
});

test("falls back to demo observations when no real observation exists", () => {
  const obs = [
    makeObs({ id: "demo-1", observation_date: "2026-11-25", is_demo: true, ndvi_avg: 0.58 }),
    makeObs({ id: "demo-2", observation_date: "2026-11-18", is_demo: true, ndvi_avg: 0.52 }),
  ];

  const selected = selectPrimaryObservation(obs);
  assert.equal(selected.hasRealObservations, false);
  assert.equal(selected.latest?.id, "demo-1");
  assert.equal(selected.previous?.id, "demo-2");
});

test("selects 2026-11-24 real Sentinel-2 over 2026-11-25 demo and pairs with 2026-11-11 real", () => {
  const obs = [
    makeObs({ id: "demo-1125", observation_date: "2026-11-25", is_demo: true, ndvi_avg: 0.58 }),
    makeObs({ id: "real-1124", observation_date: "2026-11-24", is_demo: false, ndvi_avg: 0.1881 }),
    makeObs({ id: "real-1111", observation_date: "2026-11-11", is_demo: false, ndvi_avg: 0.1976 }),
    makeObs({ id: "real-1109", observation_date: "2026-11-09", is_demo: false, ndvi_avg: 0.1378 }),
    makeObs({ id: "real-1104", observation_date: "2026-11-04", is_demo: false, ndvi_avg: 0.2239 }),
  ];

  const selected = selectPrimaryObservation(obs);
  assert.equal(selected.hasRealObservations, true);
  assert.equal(selected.latest?.observation_date, "2026-11-24");
  assert.equal(selected.latest?.ndvi_avg, 0.1881);
  assert.equal(selected.latest?.is_demo, false);
  assert.equal(selected.previous?.observation_date, "2026-11-11");
  assert.equal(selected.previous?.ndvi_avg, 0.1976);
  assert.equal(selected.previous?.is_demo, false);
});
