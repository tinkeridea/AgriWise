"use client";

import dynamic from "next/dynamic";
import type {
  FarmerProfile,
  FieldObservationsResponse,
  FieldRecord,
} from "@/lib/api";
import {
  getFieldHealthCopy,
  getLocalizedGreennessLabel,
} from "@/lib/fieldHealthLocalization";
import { geoJSONPolygonToPoints } from "@/lib/geo";
import {
  getDashboardChromeCopy,
  getHomeCopy,
  getHomeFieldTrendSummary,
} from "@/lib/homeLocalization";
import { selectPrimaryObservation } from "@/lib/observationSelection";
import { getIrrigationLabel, getMyFieldsCopy } from "@/lib/stage4Localization";
import { readStoredPreferredLanguage } from "@/lib/startupResilience";

const FieldMapEditor = dynamic(() => import("@/components/FieldMapEditor"), {
  ssr: false,
  loading: () => (
    <div className="flex h-72 items-center justify-center rounded-xl border border-warm-300 bg-warm-100 text-xs text-forest-700">
      {
        getDashboardChromeCopy(readStoredPreferredLanguage() ?? "Hinglish")
          .loadingFieldMapText
      }
    </div>
  ),
});

export type NavTab =
  | "home"
  | "fields"
  | "health"
  | "assistant"
  | "history"
  | "profile";

interface FarmerHomeViewProps {
  activeFarmer: FarmerProfile | null;
  farmersLoading: boolean;
  fields: FieldRecord[];
  fieldsLoading: boolean;
  selectedField: FieldRecord | null;
  onSelectFieldId: (fieldId: string) => void;
  observations: FieldObservationsResponse | null;
  observationsLoading: boolean;
  observationsError: string | null;
  onNavigate: (tab: NavTab) => void;
  onSelectSampleQuestion?: (question: string) => void;
  onOpenVoiceFullScreen: () => void;
}

export default function FarmerHomeView({
  activeFarmer,
  farmersLoading,
  fields,
  fieldsLoading,
  selectedField,
  onSelectFieldId,
  observations,
  observationsLoading,
  observationsError,
  onNavigate,
  onSelectSampleQuestion,
  onOpenVoiceFullScreen,
}: FarmerHomeViewProps) {
  const lang = activeFarmer?.preferred_language ?? "Hinglish";
  const copy = getHomeCopy(activeFarmer);
  const healthCopy = getFieldHealthCopy(lang);
  const fieldsCopy = getMyFieldsCopy(lang);
  const {
    latest,
    previous: previousValid,
    hasRealObservations,
  } = selectPrimaryObservation(observations?.observations ?? []);

  const ndviDelta =
    latest &&
    latest.ndvi_avg !== null &&
    previousValid &&
    previousValid.ndvi_avg !== null
      ? Number((latest.ndvi_avg - previousValid.ndvi_avg).toFixed(2))
      : null;

  const totalHectares = fields.reduce(
    (sum, f) => sum + f.calculated_area_hectares,
    0
  );
  const totalAcres = fields.reduce(
    (sum, f) => sum + f.calculated_area_acres,
    0
  );

  return (
    <div className="space-y-7 overflow-x-hidden">
      {/* 1. Editorial Agricultural Landscape Hero */}
      <section className="agri-hero-surface agri-card-enter relative overflow-hidden rounded-[28px] border border-forest-700/70 text-warm-50">
        {/* Multi-layered Agricultural Valley & Sunlit Terraces SVG Visual */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 480"
          preserveAspectRatio="xMidYMid slice"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-75"
        >
          <defs>
            <radialGradient id="sunHorizon" cx="76%" cy="22%" r="42%">
              <stop offset="0%" stopColor="#A3E635" stopOpacity="0.34" />
              <stop offset="45%" stopColor="#4D7C0F" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#0B1E13" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="ridgeBack" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#285B3E" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#0F2418" stopOpacity="0.25" />
            </linearGradient>
            <linearGradient id="ridgeMid" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#356E4B" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#143120" stopOpacity="0.45" />
            </linearGradient>
            <linearGradient id="terraceFront" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#1D442D" stopOpacity="0.88" />
              <stop offset="55%" stopColor="#2A6141" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#143120" stopOpacity="0.9" />
            </linearGradient>
          </defs>

          <rect width="1200" height="480" fill="url(#sunHorizon)" />

          {/* Distant Misty Ridge */}
          <path
            d="M0 245 Q 210 175 450 220 T 920 185 T 1200 215 L 1200 480 L 0 480 Z"
            fill="url(#ridgeBack)"
          />
          {/* Mid Agricultural Valley & Terraces */}
          <path
            d="M0 295 Q 280 235 610 285 T 1200 250 L 1200 480 L 0 480 Z"
            fill="url(#ridgeMid)"
          />
          {/* Foreground Cultivated Contour Slopes */}
          <path
            d="M0 360 Q 340 300 720 355 T 1200 320 L 1200 480 L 0 480 Z"
            fill="url(#terraceFront)"
          />

          {/* Subtle Crop Furrow & Topographic Lines */}
          <path
            d="M-20 315 Q 280 255 610 305 T 1220 270"
            fill="none"
            stroke="#A3E635"
            strokeOpacity="0.28"
            strokeWidth="1.2"
          />
          <path
            d="M-20 340 Q 310 280 650 330 T 1220 296"
            fill="none"
            stroke="#DCE8DF"
            strokeOpacity="0.2"
            strokeWidth="1"
          />
          <path
            d="M-20 385 Q 350 325 740 380 T 1220 348"
            fill="none"
            stroke="#A3E635"
            strokeOpacity="0.22"
            strokeWidth="1.2"
          />
          <path
            d="M-20 415 Q 370 358 760 410 T 1220 382"
            fill="none"
            stroke="#DCE8DF"
            strokeOpacity="0.16"
            strokeWidth="1"
          />

          {/* Stylized Field Boundary Geometry in Horizon Vista */}
          <polygon
            points="795,74 975,54 1030,172 855,204"
            fill="#A3E635"
            fillOpacity="0.10"
            stroke="#A3E635"
            strokeOpacity="0.55"
            strokeWidth="1.6"
            strokeDasharray="7 5"
          />
          <polygon
            points="825,95 955,80 995,158 872,180"
            fill="none"
            stroke="#DCE8DF"
            strokeOpacity="0.26"
            strokeWidth="1"
          />
          <circle cx="795" cy="74" r="4.5" fill="#A3E635" />
          <circle cx="975" cy="54" r="4.5" fill="#A3E635" />
          <circle cx="1030" cy="172" r="4.5" fill="#A3E635" />
          <circle cx="855" cy="204" r="4.5" fill="#A3E635" />
        </svg>

        {/* Subtle Atmospheric Particles */}
        <span
          aria-hidden="true"
          className="agri-particle pointer-events-none absolute left-16 top-12 h-2.5 w-2.5 rounded-full bg-limeaccent-400/60 blur-[1px]"
        />
        <span
          aria-hidden="true"
          className="agri-particle-delay pointer-events-none absolute right-1/3 top-20 h-2 w-2 rounded-full bg-warm-50/45 blur-[1px]"
        />
        <span
          aria-hidden="true"
          className="agri-particle pointer-events-none absolute bottom-24 right-14 h-3 w-3 rounded-full bg-limeaccent-400/35 blur-[2px]"
        />

        <div className="relative z-10 p-6 sm:p-9 lg:p-10">
          <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
            <div className="max-w-2xl space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-limeaccent-400/40 bg-forest-950/65 px-3 py-1 text-[11px] font-semibold tracking-wide text-limeaccent-400 backdrop-blur-sm">
                  <span className="h-1.5 w-1.5 rounded-full bg-limeaccent-400" />
                  {copy.languageModeBadge}
                </span>
                {activeFarmer?.location && (
                  <span className="rounded-full border border-white/15 bg-forest-950/50 px-3 py-1 text-[11px] font-medium text-sage-100 backdrop-blur-sm">
                    {activeFarmer.location}
                  </span>
                )}
                {activeFarmer?.is_demo && (
                  <span className="rounded-full bg-limeaccent-400 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-forest-950 shadow-sm">
                    {copy.demoAccountBadge}
                  </span>
                )}
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-limeaccent-400/90">
                  AgriWise
                </p>
                <h2 className="mt-1.5 text-3xl font-bold tracking-tight text-warm-50 sm:text-5xl">
                  {farmersLoading
                    ? copy.loadingLabel
                    : copy.greeting}
                </h2>
                <p className="mt-3 max-w-xl text-base leading-relaxed text-sage-100 sm:text-lg">
                  {copy.welcomeSubtitle}
                </p>
              </div>
            </div>

            {/* Primary Voice Action Pod */}
            <div className="relative flex flex-col gap-4 rounded-2xl border border-limeaccent-400/30 bg-forest-950/75 p-5 shadow-xl backdrop-blur-md sm:min-w-[340px]">
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={onOpenVoiceFullScreen}
                  aria-label={copy.voiceButtonLabel}
                  className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-limeaccent-400 to-limeaccent-500 text-forest-950 shadow-lg transition hover:scale-105 focus:outline-none focus:ring-2 focus:ring-limeaccent-400 focus:ring-offset-2 focus:ring-offset-forest-950"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    className="h-7 w-7"
                    aria-hidden="true"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"
                    />
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v4M8 23h8"
                    />
                  </svg>
                </button>

                <div>
                  <p className="text-base font-bold text-warm-50">
                    {copy.voiceButtonLabel}
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-sage-200">
                    {copy.voiceSupportingText}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onOpenVoiceFullScreen}
                className="w-full rounded-xl bg-limeaccent-400 px-4 py-3 text-sm font-bold text-forest-950 shadow-sm transition hover:bg-limeaccent-500"
              >
                {copy.voiceButtonLabel}
              </button>

              <div className="space-y-2 border-t border-white/15 pt-3">
                <p className="text-[11px] font-semibold text-sage-200">
                  {copy.sampleQuestionsHeading}
                </p>
                <div className="flex flex-wrap gap-2">
                  {copy.sampleQuestions.map((question) => (
                    <button
                      key={question}
                      type="button"
                      onClick={() =>
                        onSelectSampleQuestion
                          ? onSelectSampleQuestion(question)
                          : onNavigate("assistant")
                      }
                      className="min-h-[44px] rounded-xl border border-white/20 bg-forest-900/80 px-3 py-2 text-left text-xs font-medium text-warm-50 transition hover:bg-forest-800"
                    >
                      {question}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Integrated Farm Snapshot Strip */}
          <div className="mt-7 grid gap-3 border-t border-white/15 pt-5 sm:grid-cols-3">
            <div className="rounded-xl border border-white/10 bg-forest-950/55 px-4 py-3 backdrop-blur-sm">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-sage-200">
                {copy.registeredFieldsLabel}
              </p>
              <p className="mt-0.5 text-lg font-bold text-warm-50">
                {fieldsLoading
                  ? "—"
                  : `${fields.length} ${fields.length === 1 ? copy.fieldSingular : copy.fieldPlural}`}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-forest-950/55 px-4 py-3 backdrop-blur-sm">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-sage-200">
                {copy.totalAreaLabel}
              </p>
              <p className="mt-0.5 text-lg font-bold text-warm-50">
                {fields.length > 0
                  ? `${totalAcres.toFixed(1)} ${fieldsCopy.areaUnitShort.acres} (${totalHectares.toFixed(1)} ${fieldsCopy.areaUnitShort.hectares})`
                  : copy.noFieldsYet}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-forest-950/55 px-4 py-3 backdrop-blur-sm">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-sage-200">
                {copy.activeCropLabel}
              </p>
              <p className="mt-0.5 text-lg font-bold text-limeaccent-400">
                {selectedField
                  ? `${selectedField.crop_name} · ${selectedField.name}`
                  : copy.notSelectedLabel}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. My Farm Summary (Botanical Sage Surface) */}
      <section className="agri-surface-sage agri-card-hover agri-stagger-1 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sage-300/60 pb-4">
          <div className="min-w-0">
            <h3 className="text-base font-bold text-forest-950">
              {copy.farmSummaryTitle}
            </h3>
            <p className="text-xs text-sage-700">{copy.farmSummarySubtitle}</p>
          </div>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            {fields.length > 1 && (
              <select
                aria-label={copy.selectFieldAriaLabel}
                value={selectedField?.id ?? ""}
                onChange={(e) => onSelectFieldId(e.target.value)}
                className="min-h-[44px] max-w-full flex-1 rounded-xl border border-sage-300 bg-warm-50 px-3 py-2 text-xs font-semibold text-forest-900 focus:border-forest-700 focus:outline-none sm:flex-initial"
              >
                {fields.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} ({f.crop_name})
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => onNavigate("fields")}
              className="min-h-[44px] rounded-xl bg-forest-900 px-4 py-2 text-xs font-semibold text-warm-50 shadow-sm transition hover:bg-forest-800"
            >
              {copy.manageFieldsButton}
            </button>
          </div>
        </div>

        {fieldsLoading ? (
          <p className="mt-4 text-xs text-sage-700">{copy.loadingFields}</p>
        ) : fields.length === 0 ? (
          <div className="agri-earth-inset mt-4 rounded-xl p-6 text-center">
            <p className="text-sm font-semibold text-forest-900">
              {copy.noFieldsTitle}
            </p>
            <p className="mt-1 text-xs text-forest-700">{copy.noFieldsBody}</p>
            <button
              type="button"
              onClick={() => onNavigate("fields")}
              className="mt-3.5 min-h-[44px] rounded-xl bg-limeaccent-400 px-4 py-2 text-xs font-bold text-forest-950 shadow-sm transition hover:bg-limeaccent-500"
            >
              {copy.registerFirstFieldButton}
            </button>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="grid gap-3.5 sm:grid-cols-3">
              <div className="agri-earth-inset min-w-0 rounded-xl p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-forest-700">
                  {copy.selectedFieldLabel}
                </p>
                <p className="mt-1 break-words text-lg font-bold text-forest-950">
                  {selectedField?.name ?? "—"}
                </p>
                <p className="mt-0.5 text-xs text-forest-700">
                  {selectedField
                    ? `${selectedField.reported_area.toFixed(2)} ${fieldsCopy.areaUnitShort[selectedField.area_unit]}`
                    : ""}
                </p>
              </div>

              <div className="agri-earth-inset min-w-0 rounded-xl p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-forest-700">
                  {copy.cropAndSowingLabel}
                </p>
                <p className="mt-1 break-words text-lg font-bold text-forest-950">
                  {selectedField?.crop_name ?? "—"}
                </p>
                <p className="mt-0.5 text-xs text-forest-700">
                  {selectedField
                    ? `${copy.sownPrefix} ${selectedField.sowing_date}`
                    : ""}
                </p>
              </div>

              <div className="agri-earth-inset min-w-0 rounded-xl p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-forest-700">
                  {copy.irrigationSourceLabel}
                </p>
                <p className="mt-1 break-words text-lg font-bold text-forest-950">
                  {selectedField
                    ? getIrrigationLabel(selectedField.irrigation_source, lang)
                    : "—"}
                </p>
                <p className="mt-0.5 text-xs text-forest-700">
                  {copy.boundaryConfirmedLabel}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {fields.map((field) => {
                const isSelected = field.id === selectedField?.id;
                return (
                  <button
                    key={field.id}
                    type="button"
                    onClick={() => onSelectFieldId(field.id)}
                    className={`min-h-[44px] rounded-full border px-4 py-2 text-xs font-semibold transition ${
                      isSelected
                        ? "border-forest-950 bg-forest-900 text-warm-50 shadow-sm ring-2 ring-limeaccent-400/70"
                        : "border-sage-300 bg-warm-50/90 text-forest-900 hover:border-forest-700 hover:bg-warm-50"
                    }`}
                  >
                    {field.name} · {field.crop_name}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* 3. Asymmetric Crop Condition (Deep Forest) & 4. Latest Observation (Warm Ivory) */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Crop Condition Card — Deep Forest Centerpiece */}
        <section className="agri-surface-forest agri-card-hover agri-stagger-2 relative flex flex-col justify-between overflow-hidden rounded-2xl p-6 text-warm-50 lg:col-span-7">
          {/* Decorative Organic Contour Line */}
          <svg
            aria-hidden="true"
            viewBox="0 0 400 180"
            className="pointer-events-none absolute -bottom-6 -right-8 h-44 w-72 opacity-20"
          >
            <path
              d="M20 160 Q 140 60 280 120 T 390 40"
              fill="none"
              stroke="#A3E635"
              strokeWidth="1.5"
            />
            <path
              d="M40 175 Q 160 85 300 140 T 400 70"
              fill="none"
              stroke="#DCE8DF"
              strokeWidth="1"
            />
          </svg>

          <div className="relative z-10">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xl font-bold text-warm-50">
                  {copy.fieldUpdateHeading}
                </h3>
                {selectedField && (
                  <p className="mt-0.5 text-sm text-sage-200">
                    {selectedField.name} · {selectedField.crop_name}
                  </p>
                )}
              </div>
              {latest && (
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    latest.is_demo
                      ? "bg-limeaccent-400 text-forest-950"
                      : "border border-limeaccent-400/50 bg-forest-950/70 text-limeaccent-300"
                  }`}
                >
                  {latest.is_demo ? healthCopy.demoBadge : healthCopy.realBadge}
                </span>
              )}
            </div>

            {!selectedField ? (
              <p className="mt-5 text-sm text-sage-200">
                {copy.noFieldMessage}
              </p>
            ) : observationsLoading ? (
              <div className="mt-6 flex items-center gap-3 text-sm text-sage-200">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-limeaccent-400 border-t-transparent" />
                {copy.loadingLabel}
              </div>
            ) : observationsError ? (
              <div className="mt-5 rounded-xl border border-white/15 bg-forest-950/60 p-4 text-sm text-sage-100">
                {copy.noObservationMessage}
              </div>
            ) : latest ? (
              <div className="mt-5 space-y-4">
                <p className="text-base font-medium leading-relaxed text-warm-50 sm:text-lg">
                  {getHomeFieldTrendSummary(
                    lang,
                    latest,
                    previousValid,
                    ndviDelta
                  )}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-sage-200">
                  <span>{latest.observation_date}</span>
                  <button
                    type="button"
                    onClick={() => onNavigate("health")}
                    className="min-h-[44px] rounded-xl border border-limeaccent-400/50 bg-forest-950/60 px-4 py-2 text-xs font-semibold text-limeaccent-300 transition hover:bg-forest-900"
                  >
                    {copy.viewDetailsLabel}
                  </button>
                </div>
              </div>
            ) : (
              <p className="mt-5 text-sm text-sage-200">
                {copy.noObservationMessage}
              </p>
            )}
          </div>

          <div className="relative z-10 mt-6 rounded-xl border border-white/10 bg-forest-950/60 px-4 py-3 text-xs text-sage-200">
            <strong className="text-warm-50">{copy.noteLabel}</strong>{" "}
            {copy.noteText}
          </div>
        </section>

        {/* Latest Field Observation Card — Simplified Farmer Presentation */}
        <section className="agri-surface-ivory agri-card-hover agri-stagger-3 flex flex-col justify-between rounded-2xl p-5 sm:p-6 lg:col-span-5">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-widest text-forest-700">
                  {copy.recordedPassEyebrow}
                </p>
                <h3 className="mt-0.5 text-lg font-bold text-forest-950">
                  {copy.latestObservationTitle}
                </h3>
              </div>
              {latest && (
                <span
                  className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                    latest.is_demo
                      ? "bg-limeaccent-400 text-forest-950 shadow-sm"
                      : "bg-forest-900 text-warm-50"
                  }`}
                >
                  {latest.is_demo ? healthCopy.demoBadge : healthCopy.realBadge}
                </span>
              )}
            </div>

            {!selectedField ? (
              <p className="mt-4 text-xs text-forest-700">
                {copy.noFieldSelectedYet}
              </p>
            ) : observationsLoading ? (
              <p className="mt-4 text-xs text-forest-700">
                {copy.checkingObservation}
              </p>
            ) : observationsError ? (
              <div className="agri-sage-inset mt-4 rounded-xl p-4 text-xs text-forest-800">
                {copy.noObservationMessage}
              </div>
            ) : latest ? (
              <div className="mt-5 space-y-3">
                <div className="agri-sage-inset rounded-xl p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-forest-700">
                    {copy.observationDateNotLiveLabel}
                  </p>
                  <p className="mt-1 font-mono text-xl font-bold text-forest-950">
                    {latest.observation_date}
                  </p>
                </div>

                <div className="agri-earth-inset rounded-xl p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-forest-700">
                    {copy.greennessLevelLabel}
                  </p>
                  <p className="mt-1 text-base font-bold text-forest-950">
                    {getLocalizedGreennessLabel(latest.ndvi_avg, lang)}
                  </p>
                </div>
              </div>
            ) : (
              <p className="mt-4 text-xs text-forest-700">
                {copy.noObservationsYet}
              </p>
            )}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-warm-200/80 pt-3.5">
            <span className="text-[11px] text-forest-700">
              {copy.periodicSnapshotCaption(
                hasRealObservations && latest ? latest.observation_date : null,
                Boolean(observations?.provider_status.enabled)
              )}
            </span>
            <button
              type="button"
              onClick={() => onNavigate("health")}
              className="inline-flex min-h-[44px] items-center rounded-xl px-2 py-2 text-xs font-bold text-forest-900 underline decoration-limeaccent-500 decoration-2 underline-offset-4 transition hover:text-forest-700"
            >
              {copy.viewFieldHealthLink}
            </button>
          </div>
        </section>
      </div>

      {/* 5. Field Boundary Preview (Warm Ivory) & 8. Recent Updates (Botanical Sage) */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="agri-surface-ivory agri-stagger-3 rounded-2xl p-5 sm:p-6 lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-forest-700">
                {copy.geospatialPlotEyebrow}
              </p>
              <h3 className="mt-0.5 text-lg font-bold text-forest-950">
                {copy.boundaryPreviewTitle}
              </h3>
              <p className="text-xs text-forest-700">
                {selectedField
                  ? `${selectedField.name} · ${selectedField.reported_area.toFixed(2)} ${fieldsCopy.areaUnitShort[selectedField.area_unit]}`
                  : copy.boundaryPreviewEmpty}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("fields")}
              className="min-h-[44px] rounded-xl border border-warm-300 bg-warm-50 px-4 py-2 text-xs font-semibold text-forest-900 shadow-sm transition hover:bg-warm-100"
            >
              {copy.editBoundaryButton}
            </button>
          </div>

          {selectedField ? (
            <FieldMapEditor
              points={geoJSONPolygonToPoints(selectedField.boundary_geojson)}
              onChange={() => {}}
              confirmed={selectedField.boundary_confirmed}
              onConfirmChange={() => {}}
              areaUnit={selectedField.area_unit}
              readOnly
              language={lang}
            />
          ) : (
            <div className="agri-earth-inset flex h-64 items-center justify-center rounded-xl p-6 text-center text-xs text-forest-700">
              {copy.noBoundaryMapText}
            </div>
          )}
        </section>

        {/* Recent Farm Updates — Soft Sage Surface */}
        <section className="agri-surface-sage agri-stagger-4 rounded-2xl p-5 sm:p-6 lg:col-span-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-widest text-sage-700">
                {copy.activityFeedEyebrow}
              </p>
              <h3 className="mt-0.5 text-lg font-bold text-forest-950">
                {copy.recentUpdatesTitle}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("history")}
              className="inline-flex min-h-[44px] items-center rounded-xl px-2 py-2 text-xs font-bold text-forest-900 underline decoration-forest-700/40 underline-offset-4 hover:text-forest-700"
            >
              {copy.allHistoryLink}
            </button>
          </div>

          <div className="relative space-y-3.5 pl-4 text-xs before:absolute before:bottom-2 before:left-1.5 before:top-2 before:w-0.5 before:bg-sage-300">
            {latest && selectedField && (
              <div className="agri-earth-inset relative rounded-xl p-3.5">
                <span
                  aria-hidden="true"
                  className="absolute -left-[15px] top-4 h-2.5 w-2.5 rounded-full border-2 border-sage-100 bg-limeaccent-500"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-forest-950">
                    {copy.observationPrefix} ({latest.observation_date})
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                      latest.is_demo
                        ? "bg-limeaccent-400 text-forest-950"
                        : "bg-forest-900 text-warm-50"
                    }`}
                  >
                    {latest.is_demo
                      ? healthCopy.demoBadge
                      : healthCopy.realBadge}
                  </span>
                </div>
                <p className="mt-1 text-forest-900">
                  {selectedField.name}:{" "}
                  {getLocalizedGreennessLabel(latest.ndvi_avg, lang)}
                </p>
              </div>
            )}

            {fields.slice(0, 3).map((field) => (
              <div
                key={field.id}
                className="agri-earth-inset relative rounded-xl p-3.5"
              >
                <span
                  aria-hidden="true"
                  className="absolute -left-[15px] top-4 h-2.5 w-2.5 rounded-full border-2 border-sage-100 bg-forest-700"
                />
                <p className="font-semibold text-forest-950">
                  {field.name} ({field.crop_name})
                </p>
                <p className="mt-0.5 text-forest-700">
                  {copy.sowingDateLabel} {field.sowing_date} ·{" "}
                  {copy.irrigationLabel}{" "}
                  {getIrrigationLabel(field.irrigation_source, lang)}
                </p>
              </div>
            ))}

            {!hasRealObservations && !observations?.provider_status.enabled && (
              <div className="relative rounded-xl border border-sage-300 bg-sage-50/90 p-3.5 text-forest-900">
                <span
                  aria-hidden="true"
                  className="absolute -left-[15px] top-4 h-2.5 w-2.5 rounded-full border-2 border-sage-100 bg-sage-300"
                />
                <p className="font-semibold text-forest-950">
                  {copy.liveServicesNoticeTitle}
                </p>
                <p className="mt-1 text-sage-700">
                  {copy.liveServicesNoticeBody}
                </p>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
