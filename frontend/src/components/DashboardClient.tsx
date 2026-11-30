"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import FarmHistorySection from "@/components/FarmHistorySection";
import FarmerHomeView, { type NavTab } from "@/components/FarmerHomeView";
import FarmerProfileCard from "@/components/FarmerProfileCard";
import FieldIntelligenceReportSection from "@/components/FieldIntelligenceReportSection";
import MyFieldsSection from "@/components/MyFieldsSection";
import VegetationIntelligenceSection from "@/components/VegetationIntelligenceSection";
import VoiceAssistantSection from "@/components/VoiceAssistantSection";
import {
  getDemoFarmer,
  getFieldObservations,
  listFarmers,
  listFields,
  updateFarmer,
  type FarmerProfile,
  type FieldObservationsResponse,
  type FieldRecord,
  type PreferredLanguage,
} from "@/lib/api";
import {
  getDashboardChromeCopy,
  getLocalizedNavItems,
} from "@/lib/homeLocalization";
import {
  readStoredLanguagePreference,
  readStoredPreferredLanguage,
  resolveInitialFarmer,
  writeStoredLanguagePreference,
} from "@/lib/startupResilience";

const FieldSatelliteMapSection = dynamic(
  () => import("@/components/FieldSatelliteMapSection"),
  {
    ssr: false,
    loading: () => (
      <div className="agri-surface-ivory rounded-3xl p-6 text-xs text-forest-700">
        {
          getDashboardChromeCopy(readStoredPreferredLanguage() ?? "Hinglish")
            .loadingFieldMapText
        }
      </div>
    ),
  }
);

const ENV_DEMO_MODE =
  (process.env.NEXT_PUBLIC_DEMO_MODE ?? "true").toLowerCase() !== "false";

const LANGUAGE_OPTIONS: Array<{ value: PreferredLanguage; label: string }> = [
  { value: "Hindi", label: "हिंदी" },
  { value: "Hinglish", label: "Hinglish" },
  { value: "English", label: "English" },
];

function NavTabIcon({ tab }: { tab: NavTab }) {
  const common = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className: "h-5 w-5 shrink-0",
    "aria-hidden": true as const,
  };

  switch (tab) {
    case "home":
      return (
        <svg {...common}>
          <path d="M3 10.5L12 3l9 7.5" />
          <path d="M5 9.5V20h14V9.5" />
        </svg>
      );
    case "fields":
      return (
        <svg {...common}>
          <polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21" />
          <line x1="9" y1="3" x2="9" y2="18" />
          <line x1="15" y1="6" x2="15" y2="21" />
        </svg>
      );
    case "health":
      return (
        <svg {...common}>
          <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
          <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
        </svg>
      );
    case "assistant":
      return (
        <svg {...common}>
          <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
          <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
          <line x1="12" y1="19" x2="12" y2="22" />
        </svg>
      );
    case "history":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <polyline points="12 7 12 12 15 14" />
        </svg>
      );
    case "profile":
      return (
        <svg {...common}>
          <path d="M20 21a8 8 0 0 0-16 0" />
          <circle cx="12" cy="8" r="4" />
        </svg>
      );
  }
}

export default function DashboardClient() {
  const [activeTab, setActiveTab] = useState<NavTab>("home");
  const [voiceFullScreen, setVoiceFullScreen] = useState<boolean>(false);
  const [pendingAssistantQuestion, setPendingAssistantQuestion] = useState<
    string | null
  >(null);

  const [farmers, setFarmers] = useState<FarmerProfile[]>([]);
  const [activeFarmer, setActiveFarmer] = useState<FarmerProfile | null>(null);
  const [fallbackLanguage, setFallbackLanguage] =
    useState<PreferredLanguage>("Hinglish");
  const [farmersLoading, setFarmersLoading] = useState<boolean>(true);
  const [farmersError, setFarmersError] = useState<string | null>(null);
  const activeFarmerRef = useRef<FarmerProfile | null>(null);
  activeFarmerRef.current = activeFarmer;

  const [fields, setFields] = useState<FieldRecord[]>([]);
  const [fieldsLoading, setFieldsLoading] = useState<boolean>(false);
  const [fieldsError, setFieldsError] = useState<string | null>(null);
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(null);

  const [homeObs, setHomeObs] = useState<FieldObservationsResponse | null>(
    null
  );
  const [homeObsLoading, setHomeObsLoading] = useState<boolean>(false);
  const [homeObsError, setHomeObsError] = useState<string | null>(null);

  const selectedField =
    fields.find((f) => f.id === selectedFieldId) ?? fields[0] ?? null;

  useEffect(() => {
    const storedLang = readStoredPreferredLanguage();
    if (storedLang) {
      setFallbackLanguage(storedLang);
    }
  }, []);

  const loadFarmers = useCallback(async () => {
    setFarmersLoading(true);
    setFarmersError(null);
    try {
      let all = await listFarmers();
      if (all.length === 0 && ENV_DEMO_MODE) {
        const demo = await getDemoFarmer();
        all = [demo];
      }
      setFarmers(all);
      const stored = readStoredLanguagePreference();
      const resolved = resolveInitialFarmer(
        all,
        activeFarmerRef.current,
        stored
      );
      setActiveFarmer(resolved);
      if (
        resolved &&
        !(stored && stored.pendingSync === true && stored.farmerId === resolved.id)
      ) {
        writeStoredLanguagePreference({
          language: resolved.preferred_language,
          farmerId: resolved.id,
          pendingSync: false,
        });
      }
    } catch (err) {
      setFarmersError(
        err instanceof Error ? err.message : "Unable to load farmer profiles"
      );
    } finally {
      setFarmersLoading(false);
    }
  }, []);

  const loadFieldsForActiveFarmer = useCallback(async () => {
    if (!activeFarmer) {
      setFields([]);
      setSelectedFieldId(null);
      return;
    }
    setFieldsLoading(true);
    setFieldsError(null);
    try {
      const data = await listFields(activeFarmer.id);
      setFields(data);
      setSelectedFieldId((prev) => {
        if (prev && data.some((f) => f.id === prev)) return prev;
        return data[0]?.id ?? null;
      });
    } catch (err) {
      setFieldsError(
        err instanceof Error ? err.message : "Unable to load fields"
      );
    } finally {
      setFieldsLoading(false);
    }
  }, [activeFarmer]);

  const loadSelectedFieldObservations = useCallback(async () => {
    if (!activeFarmer || !selectedField) {
      setHomeObs(null);
      setHomeObsError(null);
      return;
    }
    setHomeObsLoading(true);
    setHomeObsError(null);
    try {
      const data = await getFieldObservations(selectedField.id, activeFarmer.id);
      setHomeObs(data);
    } catch (err) {
      setHomeObs(null);
      setHomeObsError(
        err instanceof Error
          ? err.message
          : "Observations are unavailable right now."
      );
    } finally {
      setHomeObsLoading(false);
    }
  }, [activeFarmer, selectedField]);

  useEffect(() => {
    loadFarmers();
  }, [loadFarmers]);

  useEffect(() => {
    loadFieldsForActiveFarmer();
  }, [loadFieldsForActiveFarmer]);

  useEffect(() => {
    loadSelectedFieldObservations();
  }, [loadSelectedFieldObservations]);

  function handleSelectFarmer(farmer: FarmerProfile) {
    setActiveFarmer(farmer);
    writeStoredLanguagePreference({
      language: farmer.preferred_language,
      farmerId: farmer.id,
      pendingSync: false,
    });
  }

  function handleFarmerSaved(saved: FarmerProfile, isNew: boolean) {
    setFarmers((prev) =>
      isNew ? [...prev, saved] : prev.map((f) => (f.id === saved.id ? saved : f))
    );
    setActiveFarmer(saved);
    writeStoredLanguagePreference({
      language: saved.preferred_language,
      farmerId: saved.id,
      pendingSync: false,
    });
  }

  function handleOpenVoiceFullScreen() {
    setActiveTab("assistant");
    setVoiceFullScreen(true);
  }

  async function handleLanguageChange(nextLanguage: PreferredLanguage) {
    setFallbackLanguage(nextLanguage);
    if (!activeFarmer || activeFarmer.preferred_language === nextLanguage) {
      return;
    }

    const optimistic: FarmerProfile = {
      ...activeFarmer,
      preferred_language: nextLanguage,
    };
    setActiveFarmer(optimistic);
    setFarmers((prev) =>
      prev.map((f) => (f.id === optimistic.id ? optimistic : f))
    );

    writeStoredLanguagePreference({
      language: nextLanguage,
      farmerId: activeFarmer.id,
      pendingSync: true,
    });

    try {
      const saved = await updateFarmer(activeFarmer.id, {
        preferred_language: nextLanguage,
      });
      setActiveFarmer(saved);
      setFarmers((prev) =>
        prev.map((f) => (f.id === saved.id ? saved : f))
      );
      writeStoredLanguagePreference({
        language: saved.preferred_language,
        farmerId: saved.id,
        pendingSync: false,
      });
    } catch {
      // Keep immediate optimistic UI language and pendingSync: true even if network update fails
    }
  }

  const effectiveLanguage =
    activeFarmer?.preferred_language ?? fallbackLanguage;
  const chromeCopy = getDashboardChromeCopy(effectiveLanguage);
  const navItems = getLocalizedNavItems(effectiveLanguage);

  return (
    <div className="relative min-h-screen pb-28 text-forest-900 sm:pb-10">
      {/* Subtle Organic Grain + Topographic Contour Backdrop */}
      <div
        aria-hidden="true"
        className="agri-grain-overlay pointer-events-none fixed inset-0 -z-20"
      />
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none fixed inset-0 -z-10 h-full w-full opacity-[0.11]"
      >
        <path
          d="M-40 180 Q 360 90 760 180 T 1500 130"
          fill="none"
          stroke="#163322"
          strokeWidth="1.4"
        />
        <path
          d="M-40 310 Q 420 210 860 305 T 1500 250"
          fill="none"
          stroke="#285C3F"
          strokeWidth="1.2"
        />
        <path
          d="M-40 480 Q 340 390 780 485 T 1500 420"
          fill="none"
          stroke="#163322"
          strokeWidth="1.2"
        />
        <path
          d="M-40 670 Q 460 570 920 675 T 1500 610"
          fill="none"
          stroke="#285C3F"
          strokeWidth="1.4"
        />
        <path
          d="M-40 820 Q 380 740 820 825 T 1500 770"
          fill="none"
          stroke="#163322"
          strokeWidth="1.2"
        />
      </svg>

      {/* Top Farmer Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-forest-800/90 bg-forest-950/95 text-warm-50 shadow-lg backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={() => setActiveTab("home")}
            className="flex items-center gap-3 text-left"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-limeaccent-400 text-sm font-bold text-forest-950 shadow-sm">
              AW
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight sm:text-lg">
                AgriWise
              </h1>
              <p className="text-[11px] text-forest-100">
                {chromeCopy.headerSubtitle}
              </p>
            </div>
          </button>

          {/* Desktop Navigation */}
          <nav
            aria-label="Primary farmer navigation"
            className="hidden items-center gap-1 md:flex"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? "page" : undefined}
                  onClick={() => {
                    setVoiceFullScreen(false);
                    setActiveTab(item.id);
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "bg-limeaccent-400 text-forest-950"
                      : "text-warm-100 hover:bg-forest-800 hover:text-warm-50"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Header Controls: Language Switcher + Active Farmer Pill */}
          <div className="flex items-center gap-2">
            <div
              role="group"
              aria-label="Select language"
              className="hidden items-center rounded-full border border-forest-700 bg-forest-900/90 p-0.5 sm:inline-flex"
            >
              {LANGUAGE_OPTIONS.map((opt) => {
                const selected = effectiveLanguage === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => handleLanguageChange(opt.value)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                      selected
                        ? "bg-limeaccent-400 text-forest-950"
                        : "text-warm-100 hover:text-warm-50"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setActiveTab("profile")}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-forest-700 bg-forest-800 px-3.5 py-2 text-xs font-medium text-warm-50 transition hover:bg-forest-700"
            >
              <span className="h-2 w-2 rounded-full bg-limeaccent-400" />
              <span className="max-w-[100px] truncate sm:max-w-[120px]">
                {activeFarmer?.name ?? "Profile"}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile Header Language Bar (360px / 390px friendly) */}
        <div className="flex items-center justify-center border-t border-forest-800/80 px-3 py-1.5 sm:hidden">
          <div
            role="group"
            aria-label="Select language"
            className="grid w-full max-w-xs grid-cols-3 rounded-full border border-forest-700 bg-forest-900/90 p-0.5"
          >
            {LANGUAGE_OPTIONS.map((opt) => {
              const selected = effectiveLanguage === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => handleLanguageChange(opt.value)}
                  className={`rounded-full px-2 py-1 text-center text-[11px] font-semibold transition ${
                    selected
                      ? "bg-limeaccent-400 text-forest-950"
                      : "text-warm-100 hover:text-warm-50"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Tablet Secondary Scrollable Nav */}
        <nav
          aria-label="Secondary farmer navigation"
          className="hidden gap-1 overflow-x-auto border-t border-forest-800/80 px-4 py-2 sm:flex md:hidden"
        >
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => {
                  setVoiceFullScreen(false);
                  setActiveTab(item.id);
                }}
                className={`min-h-[44px] shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? "bg-limeaccent-400 text-forest-950"
                    : "text-warm-100 hover:bg-forest-800"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {activeTab === "home" && (
          <div className="space-y-5">
            {(farmersError || fieldsError) && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-300 bg-red-50 p-4 text-xs text-red-950 shadow-sm sm:text-sm"
              >
                <div className="min-w-0">
                  <p className="font-bold">
                    {farmersError
                      ? chromeCopy.farmersErrorTitle
                      : chromeCopy.fieldsErrorTitle}
                  </p>
                  <p className="mt-0.5 text-xs text-red-900">
                    {farmersError
                      ? chromeCopy.farmersErrorBody
                      : chromeCopy.fieldsErrorBody}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={farmersError ? farmersLoading : fieldsLoading}
                  onClick={() => {
                    if (farmersError) {
                      void loadFarmers();
                    } else if (fieldsError) {
                      void loadFieldsForActiveFarmer();
                    }
                  }}
                  className="min-h-[44px] rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
                >
                  {(farmersError ? farmersLoading : fieldsLoading)
                    ? chromeCopy.retryingButton
                    : chromeCopy.retryButton}
                </button>
              </div>
            )}

            <FarmerHomeView
              activeFarmer={activeFarmer}
              farmersLoading={farmersLoading}
              fields={fields}
              fieldsLoading={fieldsLoading}
              selectedField={selectedField}
              onSelectFieldId={setSelectedFieldId}
              observations={homeObs}
              observationsLoading={homeObsLoading}
              observationsError={homeObsError}
              onNavigate={(tab) => {
                setVoiceFullScreen(false);
                setActiveTab(tab);
              }}
              onSelectSampleQuestion={(question) => {
                setPendingAssistantQuestion(question);
                setVoiceFullScreen(false);
                setActiveTab("assistant");
              }}
              onOpenVoiceFullScreen={handleOpenVoiceFullScreen}
            />
          </div>
        )}

        {activeTab === "fields" && (
          <div className="agri-card-enter">
            <MyFieldsSection
              activeFarmer={activeFarmer}
              fields={fields}
              loading={fieldsLoading}
              error={fieldsError}
              onFieldsChanged={loadFieldsForActiveFarmer}
              selectedFieldId={selectedFieldId}
              onSelectFieldForVegetation={(fieldId) => {
                setSelectedFieldId(fieldId);
                setActiveTab("health");
              }}
            />
          </div>
        )}

        {activeTab === "health" && (
          <div className="agri-card-enter space-y-6">
            <FieldIntelligenceReportSection
              activeFarmer={activeFarmer}
              selectedField={selectedField}
            />
            <FieldSatelliteMapSection
              selectedField={selectedField}
              language={activeFarmer?.preferred_language}
              observations={homeObs}
              observationsLoading={homeObsLoading}
              observationsError={homeObsError}
            />
            <VegetationIntelligenceSection
              activeFarmer={activeFarmer}
              fields={fields}
              selectedFieldId={selectedFieldId}
              onSelectFieldId={setSelectedFieldId}
            />
          </div>
        )}

        {activeTab === "assistant" && (
          <VoiceAssistantSection
            activeFarmer={activeFarmer}
            fields={fields}
            selectedFieldId={selectedFieldId}
            onSelectFieldId={setSelectedFieldId}
            onLanguageChange={handleLanguageChange}
            initialQuestion={pendingAssistantQuestion}
            onConsumeInitialQuestion={() => setPendingAssistantQuestion(null)}
            isFullScreen={voiceFullScreen}
            onToggleFullScreen={() => setVoiceFullScreen((prev) => !prev)}
          />
        )}

        {activeTab === "history" && (
          <FarmHistorySection
            fields={fields}
            selectedField={selectedField}
            onSelectFieldId={setSelectedFieldId}
            language={activeFarmer?.preferred_language}
            observations={homeObs}
            loading={homeObsLoading}
            error={homeObsError}
          />
        )}

        {activeTab === "profile" && (
          <div className="agri-card-enter">
            <FarmerProfileCard
              farmers={farmers}
              activeFarmer={activeFarmer}
              loading={farmersLoading}
              error={farmersError}
              onSelectFarmer={handleSelectFarmer}
              onFarmerSaved={handleFarmerSaved}
            />
          </div>
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile bottom navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t border-forest-800 bg-forest-950/95 text-warm-50 backdrop-blur-md sm:hidden"
      >
        {navItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-label={item.label}
              aria-current={active ? "page" : undefined}
              onClick={() => {
                setVoiceFullScreen(false);
                setActiveTab(item.id);
              }}
              className={`relative flex min-h-[52px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-center transition ${
                active
                  ? "bg-forest-900 text-limeaccent-400"
                  : "text-warm-100/90 hover:bg-forest-800"
              }`}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-2 top-0 h-0.5 rounded-full bg-limeaccent-400"
                />
              )}
              <NavTabIcon tab={item.id} />
              <span className="whitespace-nowrap text-[10px] font-semibold leading-tight">
                {item.mobileLabel}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
