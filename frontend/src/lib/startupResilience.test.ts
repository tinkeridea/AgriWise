import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import type { FarmerProfile } from "./api";
import { getDashboardChromeCopy } from "./homeLocalization.ts";
import {
  parseStoredLanguagePreference,
  resolveInitialFarmer,
} from "./startupResilience.ts";

function makeFarmer(
  id: string,
  name: string,
  preferred_language: "Hindi" | "Hinglish" | "English"
): FarmerProfile {
  return {
    id,
    name,
    preferred_language,
    location: "Karnal, Haryana",
    is_demo: false,
    created_at: "2026-11-01T00:00:00Z",
    updated_at: "2026-11-01T00:00:00Z",
  };
}

test("parseStoredLanguagePreference safely handles valid, missing, and malformed storage data", () => {
  assert.equal(parseStoredLanguagePreference(null), null);
  assert.equal(parseStoredLanguagePreference("not-json{"), null);
  assert.equal(
    parseStoredLanguagePreference(
      JSON.stringify({ language: "French", farmerId: "f1", pendingSync: false })
    ),
    null
  );
  assert.equal(
    parseStoredLanguagePreference(
      JSON.stringify({ language: "Hindi", farmerId: "", pendingSync: false })
    ),
    null
  );

  const valid = parseStoredLanguagePreference(
    JSON.stringify({ language: "Hindi", farmerId: "f2", pendingSync: true })
  );
  assert.deepEqual(valid, {
    language: "Hindi",
    farmerId: "f2",
    pendingSync: true,
  });
});

test("resolveInitialFarmer restores stored farmerId and respects pendingSync without letting stale storage override server", () => {
  const f1 = makeFarmer("f1", "Ramesh", "Hinglish");
  const f2 = makeFarmer("f2", "Sita", "English");

  // Restores stored farmerId when present and trusts server when pendingSync is false
  const restored = resolveInitialFarmer([f1, f2], null, {
    language: "Hindi",
    farmerId: "f2",
    pendingSync: false,
  });
  assert.equal(restored?.id, "f2");
  assert.equal(restored?.preferred_language, "English");

  // Preserves local language only when pendingSync is true and farmerId matches
  const pending = resolveInitialFarmer([f1, f2], null, {
    language: "Hindi",
    farmerId: "f2",
    pendingSync: true,
  });
  assert.equal(pending?.id, "f2");
  assert.equal(pending?.preferred_language, "Hindi");

  // Falls back to first farmer when stored farmerId is missing from server response
  const missingStored = resolveInitialFarmer([f1, f2], null, {
    language: "f999",
    farmerId: "f999",
    pendingSync: true,
  });
  assert.equal(missingStored?.id, "f1");
  assert.equal(missingStored?.preferred_language, "Hinglish");

  // Preserves prevActiveFarmer during retry
  const retryPreserved = resolveInitialFarmer([f1, f2], f2, null);
  assert.equal(retryPreserved?.id, "f2");
});

test("getDashboardChromeCopy localizes header subtitle, startup errors, retry, and dynamic map loading for all 3 languages", () => {
  const hi = getDashboardChromeCopy("Hindi");
  assert.equal(hi.headerSubtitle, "स्मार्ट खेती और फसल सहायक");
  assert.equal(hi.retryButton, "फिर कोशिश करें");
  assert.match(hi.loadingFieldMapText, /लोड हो रहा/);

  const hg = getDashboardChromeCopy("Hinglish");
  assert.equal(hg.headerSubtitle, "Smart Kheti aur Fasal Sahayak");
  assert.equal(hg.retryButton, "Phir Koshish Karein");
  assert.match(hg.loadingFieldMapText, /load ho raha/);

  const en = getDashboardChromeCopy("English");
  assert.equal(en.headerSubtitle, "Smart Farm & Crop Assistant");
  assert.equal(en.retryButton, "Retry");
  assert.match(en.loadingFieldMapText, /Loading field map/);
});

test("DashboardClient and FarmerHomeView wire startup retry, 44px button, pendingSync, and dynamic loading fallbacks", () => {
  const dashboardSrc = fs.readFileSync(
    path.resolve(import.meta.dirname, "../components/DashboardClient.tsx"),
    "utf8"
  );
  assert.match(dashboardSrc, /resolveInitialFarmer/);
  assert.match(dashboardSrc, /pendingSync: true/);
  assert.match(dashboardSrc, /pendingSync: false/);
  assert.match(dashboardSrc, /chromeCopy\.headerSubtitle/);
  assert.match(dashboardSrc, /chromeCopy\.farmersErrorTitle/);
  assert.match(dashboardSrc, /chromeCopy\.fieldsErrorTitle/);
  assert.match(dashboardSrc, /disabled=\{farmersError \? farmersLoading : fieldsLoading\}/);
  assert.match(dashboardSrc, /min-h-\[44px\][\s\S]*chromeCopy\.retryButton/);
  assert.match(dashboardSrc, /loadingFieldMapText/);

  const homeSrc = fs.readFileSync(
    path.resolve(import.meta.dirname, "../components/FarmerHomeView.tsx"),
    "utf8"
  );
  assert.match(homeSrc, /loadingFieldMapText/);
});
