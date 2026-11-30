import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  AREA_UNIT_ENUM_VALUES,
  getAreaUnitLabel,
  getHistoryCopy,
  getIrrigationLabel,
  getLanguageDisplayLabel,
  getMyFieldsCopy,
  getProfileCopy,
  IRRIGATION_ENUM_VALUES,
  PREFERRED_LANGUAGE_ENUM_VALUES,
} from "./stage4Localization.ts";

test("getMyFieldsCopy localizes My Fields and FieldMapEditor for Hindi, Hinglish, and English", () => {
  const hi = getMyFieldsCopy("Hindi");
  assert.equal(hi.title, "मेरे खेत");
  assert.equal(hi.cornersLabel, "कोने:");
  assert.equal(hi.clearBoundaryButton, "सीमा साफ़ करें");
  assert.equal(hi.viewHealthButton, "खेत का हाल देखें");

  const hg = getMyFieldsCopy("Hinglish");
  assert.equal(hg.title, "Mere Khet");
  assert.equal(hg.cornersLabel, "Kone:");
  assert.equal(hg.clearBoundaryButton, "Seema Saaf Karein");
  assert.equal(hg.viewHealthButton, "Khet ka Haal");

  const en = getMyFieldsCopy("English");
  assert.equal(en.title, "My Fields");
  assert.equal(en.cornersLabel, "Corners:");
  assert.equal(en.clearBoundaryButton, "Clear Boundary");
  assert.equal(en.viewHealthButton, "View Field Health");
});

test("irrigation and area unit display labels translate without changing backend enum values", () => {
  assert.deepEqual([...IRRIGATION_ENUM_VALUES], [
    "Canal",
    "Tubewell / Borewell",
    "Drip Irrigation",
    "Sprinkler",
    "Rainfed",
    "Other",
  ]);
  assert.deepEqual(AREA_UNIT_ENUM_VALUES, ["acres", "hectares"]);

  assert.equal(getIrrigationLabel("Canal", "Hindi"), "नहर");
  assert.equal(getIrrigationLabel("Rainfed", "Hinglish"), "Baarish par Nirbhar");
  assert.equal(getIrrigationLabel("Canal", "English"), "Canal");

  assert.equal(getAreaUnitLabel("acres", "Hindi"), "एकड़ (Acres)");
  assert.equal(getAreaUnitLabel("hectares", "English"), "Hectares");
});

test("MyFieldsSection preserves desktop table, adds mobile cards, 44px touch targets, and safer delete confirmation", () => {
  const myFieldsSrc = fs.readFileSync(
    path.resolve(import.meta.dirname, "../components/MyFieldsSection.tsx"),
    "utf8"
  );
  assert.match(myFieldsSrc, /space-y-3 md:hidden/);
  assert.match(myFieldsSrc, /hidden overflow-x-auto md:block/);
  assert.match(myFieldsSrc, /min-h-\[44px\]/);
  assert.match(myFieldsSrc, /pendingDeleteField/);
  assert.match(myFieldsSrc, /handleConfirmDelete/);
  assert.match(myFieldsSrc, /setDeleteError/);
  assert.match(myFieldsSrc, /role="alertdialog"/);
});

test("FieldMapEditor preserves Leaflet map behavior and removes Vertices/Polygon jargon", () => {
  const editorSrc = fs.readFileSync(
    path.resolve(import.meta.dirname, "../components/FieldMapEditor.tsx"),
    "utf8"
  );
  assert.match(editorSrc, /L\.map\(/);
  assert.match(editorSrc, /L\.polygon\(/);
  assert.match(editorSrc, /fitBounds/);
  assert.match(editorSrc, /min-h-\[44px\]/);
  assert.doesNotMatch(editorSrc, /Vertices:/);
  assert.doesNotMatch(editorSrc, /Clear Polygon/);
});

test("DashboardClient updates selectedFieldId when a selected field is deleted via onFieldsChanged", () => {
  const dashboardSrc = fs.readFileSync(
    path.resolve(import.meta.dirname, "../components/DashboardClient.tsx"),
    "utf8"
  );
  assert.match(dashboardSrc, /data\.some\(\(f\) => f\.id === prev\)/);
  assert.match(dashboardSrc, /data\[0\]\?\.id \?\? null/);
  assert.match(dashboardSrc, /<FarmHistorySection[\s\S]*language=\{activeFarmer\?\.preferred_language\}/);
});

test("getHistoryCopy localizes History headings, privacy note, and Registered Fields Log for Hindi, Hinglish, and English", () => {
  const hi = getHistoryCopy("Hindi");
  assert.equal(hi.title, "खेत का इतिहास");
  assert.equal(hi.registeredFieldsLogTitle, "दर्ज किए गए खेतों का विवरण");
  assert.equal(hi.voiceTabName, "पूछें");

  const hg = getHistoryCopy("Hinglish");
  assert.equal(hg.title, "Khet ka Itihaas");
  assert.equal(hg.registeredFieldsLogTitle, "Darj Khet ka Record");
  assert.equal(hg.voiceTabName, "Poochhein");

  const en = getHistoryCopy("English");
  assert.equal(en.title, "Farm & Observation History");
  assert.equal(en.registeredFieldsLogTitle, "Registered Fields Log");
  assert.equal(en.voiceTabName, "Ask AgriWise");
});

test("FarmHistorySection uses selectHistoryObservations, localized greenness labels, 44px controls, and preserves Registered Fields Log", () => {
  const historySrc = fs.readFileSync(
    path.resolve(import.meta.dirname, "../components/FarmHistorySection.tsx"),
    "utf8"
  );
  assert.match(historySrc, /selectHistoryObservations/);
  assert.match(historySrc, /getLocalizedGreennessLabel/);
  assert.match(historySrc, /min-h-\[44px\]/);
  assert.match(historySrc, /overflow-x-hidden/);
  assert.match(historySrc, /registeredFieldsLogTitle/);
  assert.doesNotMatch(historySrc, /obs\.condition_summary/);
});

test("getProfileCopy and getLanguageDisplayLabel localize Profile for Hindi, Hinglish, and English while preserving enum values", () => {
  assert.deepEqual(PREFERRED_LANGUAGE_ENUM_VALUES, [
    "Hindi",
    "Hinglish",
    "English",
  ]);
  assert.equal(getLanguageDisplayLabel("Hindi"), "हिंदी");
  assert.equal(getLanguageDisplayLabel("Hinglish"), "Hinglish");
  assert.equal(getLanguageDisplayLabel("English"), "English");

  const hi = getProfileCopy("Hindi");
  assert.equal(hi.title, "किसान प्रोफ़ाइल");
  assert.equal(hi.demoAccountBadge, "डेमो खाता (DEMO)");
  assert.equal(hi.accountSectionTitle, "खाता बदलें या नया जोड़ें");

  const hg = getProfileCopy("Hinglish");
  assert.equal(hg.title, "Kisan Profile");
  assert.equal(hg.demoAccountBadge, "Demo Account (DEMO)");

  const en = getProfileCopy("English");
  assert.equal(en.title, "Farmer Profile");
  assert.equal(en.demoAccountBadge, "Demo Account (DEMO)");
});

test("FarmerProfileCard separates Personal Profile from Account Switching, enforces 44px controls, and preserves failed-save guard", () => {
  const profileSrc = fs.readFileSync(
    path.resolve(import.meta.dirname, "../components/FarmerProfileCard.tsx"),
    "utf8"
  );
  assert.match(profileSrc, /copy\.accountSectionTitle/);
  assert.match(profileSrc, /copy\.demoAccountNotice/);
  assert.match(profileSrc, /min-h-\[44px\]/);
  assert.match(profileSrc, /overflow-x-hidden/);
  // onFarmerSaved is only invoked after await createFarmer / await updateFarmer succeeds (inside try, before catch)
  const tryBlockMatch = profileSrc.match(/try\s*\{([\s\S]*?)\}\s*catch/);
  assert.ok(tryBlockMatch);
  assert.match(tryBlockMatch[1], /onFarmerSaved/);
  const catchBlockMatch = profileSrc.match(/catch\s*\(err\)\s*\{([\s\S]*?)\}\s*finally/);
  assert.ok(catchBlockMatch);
  assert.doesNotMatch(catchBlockMatch[1], /onFarmerSaved/);
  assert.doesNotMatch(catchBlockMatch[1], /localStorage/);
});

test("DashboardClient syncs localStorage agriwise_preferred_language on profile save and farmer switch", () => {
  const dashboardSrc = fs.readFileSync(
    path.resolve(import.meta.dirname, "../components/DashboardClient.tsx"),
    "utf8"
  );
  assert.match(dashboardSrc, /writeStoredLanguagePreference/);
  assert.match(dashboardSrc, /function handleSelectFarmer[\s\S]*writeStoredLanguagePreference\(/);
  assert.match(dashboardSrc, /function handleFarmerSaved[\s\S]*writeStoredLanguagePreference\(/);
});
