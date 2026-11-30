"use client";

import { useState } from "react";
import type {
  FieldObservationsResponse,
  FieldRecord,
  PreferredLanguage,
} from "@/lib/api";
import {
  getFieldHealthCopy,
  getLocalizedGreennessLabel,
} from "@/lib/fieldHealthLocalization";
import { selectHistoryObservations } from "@/lib/observationSelection";
import { getHistoryCopy, getMyFieldsCopy } from "@/lib/stage4Localization";

interface FarmHistorySectionProps {
  fields: FieldRecord[];
  selectedField: FieldRecord | null;
  onSelectFieldId: (fieldId: string) => void;
  language?: PreferredLanguage;
  observations: FieldObservationsResponse | null;
  loading: boolean;
  error: string | null;
}

function getGreennessBarWidth(ndvi: number | null): string {
  if (ndvi === null) return "0%";
  const clamped = Math.max(0, Math.min(1, ndvi));
  return `${Math.round(clamped * 100)}%`;
}

export default function FarmHistorySection({
  fields,
  selectedField,
  onSelectFieldId,
  language,
  observations,
  loading,
  error,
}: FarmHistorySectionProps) {
  const [showTechnicalDetails, setShowTechnicalDetails] = useState(false);

  const copy = getHistoryCopy(language);
  const healthCopy = getFieldHealthCopy(language);
  const fieldsCopy = getMyFieldsCopy(language);

  const historySelection = selectHistoryObservations(
    observations?.observations ?? []
  );

  return (
    <div className="agri-card-enter space-y-6 overflow-x-hidden">
      <section className="agri-surface-ivory overflow-x-hidden rounded-3xl p-4 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-warm-100 pb-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-forest-950">
                {copy.title}
              </h2>
              {observations && historySelection.observations.length > 0 && (
                <span
                  className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    historySelection.isDemo
                      ? "bg-limeaccent-400 text-forest-950"
                      : "bg-forest-900 text-warm-50"
                  }`}
                >
                  {historySelection.isDemo
                    ? healthCopy.demoBadge
                    : healthCopy.realBadge}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-forest-700">{copy.subtitle}</p>
          </div>

          {fields.length > 0 && (
            <select
              aria-label={copy.selectFieldAriaLabel}
              value={selectedField?.id ?? ""}
              onChange={(e) => onSelectFieldId(e.target.value)}
              className="min-h-[44px] w-full max-w-full rounded-xl border border-warm-200 bg-warm-50 px-3 py-2 text-xs font-medium text-forest-900 sm:w-auto"
            >
              {fields.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({f.crop_name})
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="mt-4 rounded-xl border border-warm-200 bg-warm-50 px-4 py-3 text-xs leading-relaxed text-forest-800">
          {copy.voicePrivacyNotePrefix} <strong>{copy.voiceTabName}</strong>{" "}
          {copy.voicePrivacyNoteSuffix}
        </div>

        {!selectedField ? (
          <div className="mt-5 rounded-xl border border-dashed border-warm-200 bg-warm-50 p-6 text-center text-xs text-forest-700">
            {copy.emptyNoFieldPrefix} <strong>{copy.myFieldsTabName}</strong>{" "}
            {copy.emptyNoFieldSuffix}
          </div>
        ) : loading ? (
          <p className="mt-5 text-xs text-forest-700">{copy.loadingHistory}</p>
        ) : error ? (
          <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-900">
            {error}
          </div>
        ) : historySelection.observations.length > 0 ? (
          <div className="mt-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-forest-700">
              <span className="font-semibold text-forest-900">
                {selectedField.name}
              </span>
              <span>{copy.sortedNewestLabel}</span>
            </div>

            <div className="space-y-3">
              {historySelection.observations.map((obs) => (
                <div
                  key={obs.id}
                  className="rounded-xl border border-warm-200 bg-warm-50 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-forest-900">
                        {obs.observation_date}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          obs.is_demo
                            ? "bg-limeaccent-400 text-forest-950"
                            : "bg-forest-900 text-warm-50"
                        }`}
                      >
                        {obs.is_demo
                          ? healthCopy.demoBadge
                          : healthCopy.realBadge}
                      </span>
                    </div>

                    <span className="text-xs font-semibold text-forest-950">
                      {getLocalizedGreennessLabel(obs.ndvi_avg, language)}
                    </span>
                  </div>

                  <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-warm-200">
                    <div
                      className={`agri-ndvi-bar-fill h-full rounded-full ${
                        obs.ndvi_avg === null
                          ? "bg-warm-200"
                          : obs.ndvi_avg >= 0.35
                            ? "bg-gradient-to-r from-forest-700 to-limeaccent-500"
                            : "bg-limeaccent-500"
                      }`}
                      style={{ width: getGreennessBarWidth(obs.ndvi_avg) }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-3 pt-1">
              <button
                type="button"
                aria-expanded={showTechnicalDetails}
                onClick={() => setShowTechnicalDetails((prev) => !prev)}
                className="min-h-[44px] rounded-xl border border-warm-300 bg-white px-4 py-2 text-xs font-semibold text-forest-900 hover:bg-warm-100"
              >
                {showTechnicalDetails
                  ? copy.hideTechnicalDetails
                  : copy.showTechnicalDetails}
              </button>

              {showTechnicalDetails && (
                <div className="space-y-2 rounded-xl border border-warm-200 bg-warm-50 p-3.5 text-xs text-forest-800">
                  {historySelection.observations.map((obs) => (
                    <div
                      key={`${obs.id}-tech`}
                      className="flex flex-wrap items-center justify-between gap-2 border-b border-warm-200/70 pb-2 last:border-b-0 last:pb-0"
                    >
                      <span className="font-mono font-semibold text-forest-900">
                        {obs.observation_date}
                      </span>
                      <div className="flex flex-wrap items-center gap-3">
                        <span>
                          NDVI:{" "}
                          <strong className="text-forest-950">
                            {obs.ndvi_avg !== null
                              ? obs.ndvi_avg.toFixed(2)
                              : copy.unavailableLabel}
                          </strong>
                        </span>
                        {obs.cloud_cover_pct !== null && (
                          <span>
                            {copy.cloudLabel} {obs.cloud_cover_pct.toFixed(1)}%
                          </span>
                        )}
                        <span className="text-forest-700">{obs.source}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="rounded-xl border border-warm-200 bg-warm-100 px-4 py-3 text-xs text-forest-900">
                <strong>{copy.safetyNoteLabel}</strong> {copy.safetyNoteText}
              </div>
            </div>
          </div>
        ) : (
          <p className="mt-5 text-xs text-forest-700">
            {copy.emptyObservations}
          </p>
        )}
      </section>

      {fields.length > 0 && (
        <section className="agri-surface-sage overflow-x-hidden rounded-3xl p-4 sm:p-7">
          <h3 className="text-sm font-bold text-forest-900">
            {copy.registeredFieldsLogTitle}
          </h3>
          <div className="mt-3 space-y-2.5">
            {fields.map((field) => (
              <div
                key={field.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-warm-200 bg-warm-50 px-4 py-3 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-semibold text-forest-900">
                    {field.name}
                  </span>{" "}
                  <span className="text-forest-700">
                    · {field.crop_name} · {field.reported_area.toFixed(2)}{" "}
                    {fieldsCopy.areaUnitShort[field.area_unit]}
                  </span>
                </div>
                <span className="text-forest-700">
                  {copy.sownPrefix} {field.sowing_date}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
