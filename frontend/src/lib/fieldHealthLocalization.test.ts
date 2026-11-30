import assert from "node:assert/strict";
import test from "node:test";
import {
  getFieldHealthCopy,
  getLocalizedGreennessLabel,
} from "./fieldHealthLocalization.ts";

test("getFieldHealthCopy returns localized headings for Hindi, Hinglish, and English", () => {
  const hi = getFieldHealthCopy("Hindi");
  assert.equal(hi.summaryTitle, "खेत का हाल");
  assert.equal(hi.mapTitle, "खेत का नक्शा");
  assert.equal(hi.historyTitle, "पिछली जानकारी");
  assert.doesNotMatch(hi.mapSubtitle("गेहूं"), /PostGIS|GeoJSON/i);
  assert.doesNotMatch(hi.missingBoundaryText, /GeoJSON/i);

  const hg = getFieldHealthCopy("Hinglish");
  assert.equal(hg.summaryTitle, "Khet ka Haal");
  assert.equal(hg.mapTitle, "Khet ka Naksha");
  assert.equal(hg.historyTitle, "Pichhli Jaankari");

  const en = getFieldHealthCopy("English");
  assert.equal(en.summaryTitle, "Field Summary");
  assert.equal(en.mapTitle, "Field Map");
  assert.equal(en.historyTitle, "Field History");
});

test("getLocalizedGreennessLabel maps NDVI ranges into localized greenness levels", () => {
  assert.equal(getLocalizedGreennessLabel(null, "Hindi"), "उपलब्ध नहीं");
  assert.equal(getLocalizedGreennessLabel(0.1, "Hindi"), "बहुत कम हरियाली");
  assert.equal(getLocalizedGreennessLabel(0.25, "Hinglish"), "Kam Hariyali");
  assert.equal(getLocalizedGreennessLabel(0.45, "English"), "Moderate Greenness");
  assert.equal(getLocalizedGreennessLabel(0.75, "English"), "High Greenness");
});
