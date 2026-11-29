"use client";

import { useCallback, useEffect, useState } from "react";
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
  type FarmerProfile,
  type FieldObservationsResponse,
  type FieldRecord,
} from "@/lib/api";

const FieldSatelliteMapSection = dynamic(
  () => import("@/components/FieldSatelliteMapSection"),
  {
    ssr: false,
    loading: () => (
      <div className="agri-surface-ivory rounded-3xl p-6 text-xs text-forest-700">
        Loading Field Map &amp; Satellite Visualization...
      </div>
    ),
  }
);

const ENV_DEMO_MODE =
  (process.env.NEXT_PUBLIC_DEMO_MODE ?? "true").toLowerCase() !== "false";

const NAV_ITEMS: Array<{ id: NavTab; label: string }> = [
  { id: "home", label: "Home" },
  { id: "fields", label: "My Fields" },
  { id: "health", label: "Field Health" },
  { id: "assistant", label: "Ask AgriWise" },
  { id: "history", label: "History" },
  { id: "profile", label: "Profile" },
];

export default function DashboardClient() {
  const [activeTab, setActiveTab] = useState<NavTab>("home");
  const [voiceFullScreen, setVoiceFullScreen] = useState<boolean>(false);

  const [farmers, setFarmers] = useState<FarmerProfile[]>([]);
  const [activeFarmer, setActiveFarmer] = useState<FarmerProfile | null>(null);
  const [farmersLoading, setFarmersLoading] = useState<boolean>(true);
  const [farmersError, setFarmersError] = useState<string | null>(null);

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
      setActiveFarmer((prev) => {
        if (prev) {
          const match = all.find((f) => f.id === prev.id);
          if (match) return match;
        }
        return all[0] ?? null;
      });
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

  function handleFarmerSaved(saved: FarmerProfile, isNew: boolean) {
    setFarmers((prev) =>
      isNew ? [...prev, saved] : prev.map((f) => (f.id === saved.id ? saved : f))
    );
    setActiveFarmer(saved);
  }

  function handleOpenVoiceFullScreen() {
    setActiveTab("assistant");
    setVoiceFullScreen(true);
  }

  return (
    <div className="relative min-h-screen pb-20 text-forest-900 sm:pb-10">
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
                Smart Farm &amp; Crop Assistant
              </p>
            </div>
          </button>

          {/* Desktop Navigation */}
          <nav
            aria-label="Primary farmer navigation"
            className="hidden items-center gap-1 md:flex"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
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

          {/* Active Farmer Quick Pill */}
          <button
            type="button"
            onClick={() => setActiveTab("profile")}
            className="inline-flex items-center gap-2 rounded-full border border-forest-700 bg-forest-800 px-3 py-1.5 text-xs font-medium text-warm-50 transition hover:bg-forest-700"
          >
            <span className="h-2 w-2 rounded-full bg-limeaccent-400" />
            <span className="max-w-[120px] truncate">
              {activeFarmer?.name ?? "Profile"}
            </span>
          </button>
        </div>

        {/* Tablet Secondary Scrollable Nav */}
        <nav
          aria-label="Secondary farmer navigation"
          className="hidden gap-1 overflow-x-auto border-t border-forest-800/80 px-4 py-2 sm:flex md:hidden"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setVoiceFullScreen(false);
                  setActiveTab(item.id);
                }}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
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
            onOpenVoiceFullScreen={handleOpenVoiceFullScreen}
          />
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
            isFullScreen={voiceFullScreen}
            onToggleFullScreen={() => setVoiceFullScreen((prev) => !prev)}
          />
        )}

        {activeTab === "history" && (
          <FarmHistorySection
            fields={fields}
            selectedField={selectedField}
            onSelectFieldId={setSelectedFieldId}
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
              onSelectFarmer={setActiveFarmer}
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
        {NAV_ITEMS.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setVoiceFullScreen(false);
                setActiveTab(item.id);
              }}
              className={`relative px-1 py-3 text-center text-[10px] font-semibold transition ${
                active
                  ? "bg-forest-900 text-limeaccent-400"
                  : "text-warm-100/90 hover:bg-forest-800"
              }`}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-3 top-0 h-0.5 rounded-full bg-limeaccent-400"
                />
              )}
              {item.label}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
