import assert from "node:assert/strict";
import test from "node:test";
import type { FieldIntelligenceReport } from "./api";
import {
  buildFarmerFriendlyExplanation,
  NDVI_TREND_THRESHOLD,
} from "./fieldReportExplanation";

function makeReport(
  overrides: Partial<FieldIntelligenceReport> = {}
): FieldIntelligenceReport {
  return {
    field_id: "4b257622-e7aa-4e9c-a454-77d4cb51b83e",
    field_name: "North canal plot",
    data_mode: "real",
    is_demo: false,
    sufficient_data: true,
    valid_real_observations_count: 4,
    valid_demo_observations_count: 0,
    total_observations_count: 4,
    latest_ndvi: 0.25,
    previous_ndvi: 0.2,
    ndvi_change_abs: 0.05,
    ndvi_change_pct: 25.0,
    latest_observation_date: "2026-11-24",
    previous_observation_date: "2026-11-11",
    source: "Google Earth Engine (Sentinel-2 SR)",
    computation_method: "calculated",
    cloud_cover_pct: 0.5,
    interpretation: "Technical interpretation",
    safety_disclaimer: "Safety disclaimer",
    observations_used: [],
    ...overrides,
  };
}

test("classifies increasing NDVI above threshold", () => {
  const res = buildFarmerFriendlyExplanation(
    makeReport({ ndvi_change_abs: NDVI_TREND_THRESHOLD + 0.01 })
  );
  assert.equal(res.category, "increased");
  assert.equal(res.trendLabel, "हरियाली बढ़ी");
  assert.ok(res.summary.includes("हरियाली बढ़ने के संकेत"));
  assert.ok(!res.voiceText.includes("NDVI"));
});

test("classifies decreasing NDVI below negative threshold", () => {
  const res = buildFarmerFriendlyExplanation(
    makeReport({ ndvi_change_abs: -(NDVI_TREND_THRESHOLD + 0.01) })
  );
  assert.equal(res.category, "decreased");
  assert.equal(res.trendLabel, "हरियाली में कमी");
  assert.ok(res.summary.includes("हरियाली के संकेत थोड़े कम"));
  assert.ok(res.nextStep.includes("पत्तों और मिट्टी"));
});

test("treats small fluctuations within threshold as stable", () => {
  const res = buildFarmerFriendlyExplanation(
    makeReport({
      latest_ndvi: 0.1881,
      previous_ndvi: 0.1976,
      ndvi_change_abs: -0.0095,
    })
  );
  assert.equal(res.category, "stable");
  assert.equal(res.trendLabel, "हरियाली लगभग समान");
  assert.ok(res.summary.includes("कोई बड़ा बदलाव नहीं"));
});

test("handles insufficient data when previous observation is missing", () => {
  const res = buildFarmerFriendlyExplanation(
    makeReport({
      sufficient_data: true,
      previous_ndvi: null,
      ndvi_change_abs: null,
    })
  );
  assert.equal(res.category, "insufficient");
  assert.equal(res.trendLabel, "पर्याप्त जानकारी नहीं");
  assert.ok(res.summary.includes("पर्याप्त सैटेलाइट जानकारी उपलब्ध नहीं"));
});

test("marks demo data clearly in summary and voice text", () => {
  const res = buildFarmerFriendlyExplanation(
    makeReport({ is_demo: true, data_mode: "demo" })
  );
  assert.ok(res.summary.includes("DEMO DATA"));
  assert.ok(res.voiceText.includes("DEMO DATA"));
});

test("supports Hinglish and English explanations while preserving conservative threshold", () => {
  const hinglish = buildFarmerFriendlyExplanation(
    makeReport({ ndvi_change_abs: 0.05 }),
    "Hinglish"
  );
  assert.equal(hinglish.category, "increased");
  assert.equal(hinglish.trendLabel, "Hariyali badhi");
  assert.ok(!hinglish.voiceText.includes("NDVI"));

  const english = buildFarmerFriendlyExplanation(
    makeReport({ ndvi_change_abs: -0.05 }),
    "English"
  );
  assert.equal(english.category, "decreased");
  assert.equal(english.trendLabel, "Greenness decreased");
  assert.ok(!english.voiceText.includes("NDVI"));
});
