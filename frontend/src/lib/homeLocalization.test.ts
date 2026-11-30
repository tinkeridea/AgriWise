import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import type { FarmerProfile, FieldObservation } from "./api";
import { getLocalizedGreennessLabel } from "./fieldHealthLocalization";
import {
  getHomeCopy,
  getHomeFieldTrendSummary,
  getLocalizedNavItems,
} from "./homeLocalization";
import { getIrrigationLabel } from "./stage4Localization";

function makeFarmer(
  name: string,
  preferred_language: "Hindi" | "Hinglish" | "English"
): FarmerProfile {
  return {
    id: "00000000-0000-0000-0000-000000000001",
    name,
    preferred_language,
    location: "Karnal, Haryana",
    is_demo: false,
    created_at: "2026-11-01T00:00:00Z",
    updated_at: "2026-11-01T00:00:00Z",
  };
}

function makeObs(
  observation_date: string,
  ndvi_avg: number,
  is_demo: boolean
): FieldObservation {
  return {
    id: observation_date,
    field_id: "field-1",
    observation_date,
    source: is_demo ? "Demo Seed" : "Google Earth Engine (Sentinel-2 SR)",
    ndvi_avg,
    ndvi_min: null,
    ndvi_max: null,
    cloud_cover_pct: 1.0,
    data_quality: "Filtered",
    condition_summary: "Low greenness",
    is_demo,
    computation_method: is_demo ? "demo_seed" : "calculated",
    notes: null,
    created_at: "2026-11-24T00:00:00Z",
  };
}

test("returns localized navigation labels for Hindi, Hinglish, and English", () => {
  const hi = getLocalizedNavItems("Hindi");
  assert.deepEqual(
    hi.map((i) => i.label),
    ["होम", "मेरे खेत", "खेत का हाल", "पूछें", "इतिहास", "प्रोफ़ाइल"]
  );

  const hg = getLocalizedNavItems("Hinglish");
  assert.deepEqual(
    hg.map((i) => i.label),
    ["Home", "Mere Khet", "Khet Ka Haal", "Poochhein", "Itihaas", "Profile"]
  );

  const en = getLocalizedNavItems("English");
  assert.deepEqual(
    en.map((i) => i.label),
    ["Home", "My Fields", "Field Health", "Ask AgriWise", "History", "Profile"]
  );
});

test("uses dynamic farmer name and localized sample questions", () => {
  const hiCopy = getHomeCopy(makeFarmer("Sita Devi", "Hindi"));
  assert.equal(hiCopy.greeting, "नमस्ते, Sita Devi जी!");
  assert.equal(hiCopy.voiceButtonLabel, "बोलकर पूछें");
  assert.equal(hiCopy.sampleQuestions.length, 3);
  assert.equal(hiCopy.fieldUpdateHeading, "आपके खेत का हाल");

  const hgCopy = getHomeCopy(makeFarmer("Ramesh Kumar (Demo Farmer)", "Hinglish"));
  assert.equal(hgCopy.greeting, "Namaste, Ramesh Kumar ji!");
  assert.equal(hgCopy.voiceButtonLabel, "Bolkar Poochhein");

  const enCopy = getHomeCopy(makeFarmer("Amit", "English"));
  assert.equal(enCopy.greeting, "Welcome, Amit!");
  assert.equal(enCopy.voiceButtonLabel, "Ask by Voice");
});

test("field trend summary avoids unsupported healthy/normal/water claims", () => {
  const latest = makeObs("2026-11-24", 0.1881, false);
  const prev = makeObs("2026-11-11", 0.1976, false);
  const summary = getHomeFieldTrendSummary("Hinglish", latest, prev, -0.01);
  assert.ok(summary.includes("2026-11-24"));
  assert.ok(!summary.toLowerCase().includes("normal"));
  assert.ok(!summary.toLowerCase().includes("healthy"));
  assert.ok(!summary.toLowerCase().includes("water"));
});

test("HomeCopy localizes Farm Summary, Snapshot, Boundary Preview, and Recent Updates in Hindi, Hinglish, and English", () => {
  const hi = getHomeCopy(makeFarmer("Sita", "Hindi"));
  assert.equal(hi.farmSummaryTitle, "मेरे खेत का सारांश");
  assert.equal(hi.manageFieldsButton, "खेत संभालें");
  assert.equal(hi.latestObservationTitle, "ताज़ा खेत जानकारी");
  assert.equal(hi.boundaryPreviewTitle, "खेत की सीमा");
  assert.equal(hi.recentUpdatesTitle, "हाल की जानकारी");

  const hg = getHomeCopy(makeFarmer("Ramesh", "Hinglish"));
  assert.equal(hg.farmSummaryTitle, "Mere Khet ka Saaraansh");
  assert.equal(hg.manageFieldsButton, "Khet Sambhalein");
  assert.equal(hg.latestObservationTitle, "Taaza Khet Jaankari");

  const en = getHomeCopy(makeFarmer("Amit", "English"));
  assert.equal(en.farmSummaryTitle, "My Farm Summary");
  assert.equal(en.manageFieldsButton, "Manage Fields");
  assert.equal(en.latestObservationTitle, "Latest Field Observation");

  assert.equal(getLocalizedGreennessLabel(0.25, "Hindi"), "कम हरियाली");
  assert.equal(getIrrigationLabel("Canal", "Hindi"), "नहर");
});

test("FarmerHomeView passes language to FieldMapEditor, simplifies observations, uses 44px touch targets, and wires sample handoff", () => {
  const homeSrc = fs.readFileSync(
    path.resolve(import.meta.dirname, "../components/FarmerHomeView.tsx"),
    "utf8"
  );
  assert.match(homeSrc, /<FieldMapEditor[\s\S]*language=\{lang\}/);
  assert.match(homeSrc, /onSelectSampleQuestion/);
  assert.match(homeSrc, /min-h-\[44px\]/);
  assert.match(homeSrc, /getLocalizedGreennessLabel/);
  assert.match(homeSrc, /getIrrigationLabel/);
  assert.doesNotMatch(homeSrc, /Average NDVI/);
  assert.doesNotMatch(homeSrc, /Cloud Cover/);
  assert.doesNotMatch(homeSrc, /condition_summary/);
});

test("DashboardClient captures pendingAssistantQuestion without auto-submitting or modifying VoiceAssistantSection", () => {
  const dashboardSrc = fs.readFileSync(
    path.resolve(import.meta.dirname, "../components/DashboardClient.tsx"),
    "utf8"
  );
  assert.match(dashboardSrc, /pendingAssistantQuestion/);
  assert.match(dashboardSrc, /setPendingAssistantQuestion\(question\)/);
  assert.match(dashboardSrc, /setActiveTab\("assistant"\)/);
  assert.doesNotMatch(dashboardSrc, /queryAssistant\(/);
});

test("getLocalizedNavItems returns concise mobileLabel for Hindi, Hinglish, and English while preserving full labels", () => {
  const hi = getLocalizedNavItems("Hindi");
  assert.deepEqual(
    hi.map((i) => i.mobileLabel),
    ["होम", "खेत", "हाल", "पूछें", "इतिहास", "प्रोफ़ाइल"]
  );

  const hg = getLocalizedNavItems("Hinglish");
  assert.deepEqual(
    hg.map((i) => i.mobileLabel),
    ["Home", "Khet", "Haal", "Poochhein", "Itihaas", "Profile"]
  );

  const en = getLocalizedNavItems("English");
  assert.deepEqual(
    en.map((i) => i.mobileLabel),
    ["Home", "Fields", "Health", "Ask", "History", "Profile"]
  );
});

test("DashboardClient mobile navigation renders icons, aria-label, aria-current, min-h-[52px], and 44px header/tablet targets", () => {
  const dashboardSrc = fs.readFileSync(
    path.resolve(import.meta.dirname, "../components/DashboardClient.tsx"),
    "utf8"
  );
  assert.match(dashboardSrc, /function NavTabIcon/);
  assert.match(dashboardSrc, /<NavTabIcon tab=\{item\.id\} \/>/);
  assert.match(dashboardSrc, /aria-label=\{item\.label\}/);
  assert.match(dashboardSrc, /aria-current=\{active \? "page" : undefined\}/);
  assert.match(dashboardSrc, /min-h-\[52px\]/);
  assert.match(dashboardSrc, /item\.mobileLabel/);
  assert.match(dashboardSrc, /min-h-\[44px\][\s\S]*activeFarmer\?\.name/);
});

test("FieldMapEditor guards map.invalidateSize() and clears resizeTimer on unmount", () => {
  const editorSrc = fs.readFileSync(
    path.resolve(import.meta.dirname, "../components/FieldMapEditor.tsx"),
    "utf8"
  );
  assert.match(editorSrc, /const resizeTimer = setTimeout/);
  assert.match(editorSrc, /if \(mapRef\.current === map\)[\s\S]*map\.invalidateSize\(\)/);
  assert.match(editorSrc, /clearTimeout\(resizeTimer\)/);
  assert.match(editorSrc, /h-64 w-full sm:h-72/);
  assert.doesNotMatch(editorSrc, /navigator\.geolocation/);
});
