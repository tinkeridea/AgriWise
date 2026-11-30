"use client";

import { useCallback, useEffect, useState } from "react";
import {
  fetchFieldSatelliteObservations,
  getFieldObservations,
  getSatelliteStatus,
  type EarthEngineStatus,
  type FarmerProfile,
  type FieldObservation,
  type FieldObservationsResponse,
  type FieldRecord,
  type PreferredLanguage,
} from "@/lib/api";
import {
  getFieldHealthCopy,
  getLocalizedGreennessLabel,
} from "@/lib/fieldHealthLocalization";
import { selectHistoryObservations } from "@/lib/observationSelection";

interface VegetationIntelligenceSectionProps {
  activeFarmer: FarmerProfile | null;
  fields: FieldRecord[];
  selectedFieldId: string | null;
  onSelectFieldId: (fieldId: string) => void;
}

function getNdviBarWidth(ndvi: number | null): string {
  if (ndvi === null) return "0%";
  const clamped = Math.max(0, Math.min(1, ndvi));
  return `${Math.round(clamped * 100)}%`;
}

function formatNdvi(value: number | null): string {
  return value === null ? "Unavailable" : value.toFixed(2);
}

function NdviTimeSeriesChart({
  observations,
  title,
  realLegend,
  demoLegend,
}: {
  observations: FieldObservation[];
  title: string;
  realLegend: string;
  demoLegend: string;
}) {
  const { chartObservations } = selectHistoryObservations(observations);
  const points = [...chartObservations].sort((a, b) =>
    a.observation_date.localeCompare(b.observation_date)
  );

  if (points.length === 0) {
    return null;
  }

  const width = 520;
  const height = 180;
  const padX = 34;
  const padY = 20;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const coords = points.map((obs, idx) => {
    const x =
      points.length === 1
        ? padX + plotW / 2
        : padX + (idx / (points.length - 1)) * plotW;
    const clamped = Math.max(0, Math.min(1, obs.ndvi_avg ?? 0));
    const y = padY + (1 - clamped) * plotH;
    return { x, y, obs };
  });

  const polylinePoints = coords.map((c) => `${c.x},${c.y}`).join(" ");

  return (
    <div className="rounded-xl border border-warm-200 bg-warm-50 p-3.5 sm:p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-forest-800">
          {title}
        </h3>
        <div className="flex items-center gap-3 text-[11px] text-forest-700">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-forest-900" />
            {realLegend}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-limeaccent-500" />
            {demoLegend}
          </span>
        </div>
      </div>
      <div className="w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full"
          role="img"
          aria-label={title}
        >
          {[0, 0.25, 0.5, 0.75, 1].map((tick) => {
            const y = padY + (1 - tick) * plotH;
            return (
              <g key={tick}>
                <line
                  x1={padX}
                  y1={y}
                  x2={width - padX}
                  y2={y}
                  stroke="#e5e7eb"
                  strokeDasharray="3 3"
                />
                <text
                  x={padX - 6}
                  y={y + 3}
                  textAnchor="end"
                  fontSize="10"
                  fill="#4b5563"
                >
                  {tick.toFixed(2)}
                </text>
              </g>
            );
          })}
          {coords.length > 1 && (
            <polyline
              fill="none"
              stroke="#1b4332"
              strokeWidth="2.5"
              points={polylinePoints}
            />
          )}
          {coords.map(({ x, y, obs }) => (
            <g key={obs.id}>
              <circle
                cx={x}
                cy={y}
                r="5"
                fill={obs.is_demo ? "#84cc16" : "#1b4332"}
                stroke="#ffffff"
                strokeWidth="1.5"
              />
              <text
                x={x}
                y={y - 9}
                textAnchor="middle"
                fontSize="10"
                fontWeight="600"
                fill="#1b4332"
              >
                {obs.ndvi_avg?.toFixed(2)}
              </text>
              <text
                x={x}
                y={height - 4}
                textAnchor="middle"
                fontSize="9"
                fill="#4b5563"
              >
                {obs.observation_date.slice(5)}
              </text>
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}

export default function VegetationIntelligenceSection({
  activeFarmer,
  fields,
  selectedFieldId,
}: VegetationIntelligenceSectionProps) {
  const [providerStatus, setProviderStatus] =
    useState<EarthEngineStatus | null>(null);
  const [obsData, setObsData] = useState<FieldObservationsResponse | null>(
    null
  );
  const [loading, setLoading] = useState<boolean>(false);
  const [fetchingSatellite, setFetchingSatellite] = useState<boolean>(false);
  const [fetchMessage, setFetchMessage] = useState<string | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showDetailedMetrics, setShowDetailedMetrics] =
    useState<boolean>(false);

  const language: PreferredLanguage =
    activeFarmer?.preferred_language ?? "Hinglish";
  const copy = getFieldHealthCopy(language);

  const selectedField =
    fields.find((f) => f.id === selectedFieldId) ?? fields[0] ?? null;

  const loadProviderStatus = useCallback(async () => {
    try {
      const status = await getSatelliteStatus();
      setProviderStatus(status);
    } catch {
      // Handled gracefully alongside field observation errors
    }
  }, []);

  const loadObservations = useCallback(async () => {
    if (!activeFarmer || !selectedField) {
      setObsData(null);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await getFieldObservations(selectedField.id, activeFarmer.id);
      setObsData(data);
      setProviderStatus(data.provider_status);
    } catch (err) {
      setObsData(null);
      setError(
        err instanceof Error
          ? err.message
          : "Satellite observations are unavailable."
      );
    } finally {
      setLoading(false);
    }
  }, [activeFarmer, selectedField]);

  useEffect(() => {
    loadProviderStatus();
  }, [loadProviderStatus]);

  useEffect(() => {
    loadObservations();
  }, [loadObservations]);

  const handleRefreshSatelliteData = useCallback(async () => {
    if (!activeFarmer || !selectedField) return;
    setFetchingSatellite(true);
    setFetchMessage(null);
    setFetchError(null);
    try {
      const res = await fetchFieldSatelliteObservations(
        selectedField.id,
        activeFarmer.id,
        { maxCloudPct: 20 }
      );
      if (res.status === "no_imagery") {
        setFetchMessage(copy.noImageryFound);
      } else {
        setFetchMessage(
          copy.fetchedImagerySuccess(res.saved_count, res.acquisition_dates)
        );
        await loadObservations();
      }
    } catch {
      setFetchError(copy.fetchImageryError);
    } finally {
      setFetchingSatellite(false);
    }
  }, [activeFarmer, selectedField, loadObservations, copy]);

  const effectiveProvider = obsData?.provider_status ?? providerStatus;
  const historySelection = selectHistoryObservations(
    obsData?.observations ?? []
  );

  return (
    <section
      id="vegetation-intelligence"
      className="agri-surface-ivory overflow-x-hidden rounded-3xl p-4 sm:p-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-warm-100 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold text-forest-950">
              {copy.historyTitle}
            </h2>
            {obsData && historySelection.observations.length > 0 && (
              <span
                className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  historySelection.isDemo
                    ? "bg-limeaccent-400 text-forest-950"
                    : "bg-forest-900 text-warm-50"
                }`}
              >
                {historySelection.isDemo ? copy.demoBadge : copy.realBadge}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-forest-700">
            {copy.historySubtitle}
          </p>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <button
            type="button"
            disabled={!selectedField || loading || fetchingSatellite}
            onClick={loadObservations}
            className="min-h-[44px] rounded-xl border border-warm-200 bg-warm-50 px-4 py-2 text-xs font-semibold text-forest-900 hover:bg-warm-100 disabled:opacity-50"
          >
            {loading ? copy.loadingButton : copy.reloadButton}
          </button>
          <button
            type="button"
            disabled={
              !selectedField ||
              loading ||
              fetchingSatellite ||
              !effectiveProvider?.enabled
            }
            onClick={handleRefreshSatelliteData}
            className="min-h-[44px] rounded-xl bg-forest-900 px-4 py-2 text-xs font-semibold text-warm-50 hover:bg-forest-800 disabled:opacity-50"
          >
            {fetchingSatellite
              ? copy.fetchingSatelliteButton
              : copy.fetchSatelliteButton}
          </button>
        </div>
      </div>

      {fetchMessage && (
        <div className="mt-3 rounded-lg border border-forest-200 bg-forest-50 px-3 py-2 text-xs text-forest-900">
          {fetchMessage}
        </div>
      )}
      {fetchError && (
        <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
          {fetchError}
        </div>
      )}

      {!selectedField ? (
        <div className="mt-5 rounded-xl border border-dashed border-warm-200 bg-warm-50 p-6 text-center text-sm text-forest-800">
          {copy.selectFieldForHistory}
        </div>
      ) : loading ? (
        <p className="mt-5 text-xs text-forest-700">
          {copy.loadingHistory(selectedField.name)}
        </p>
      ) : error ? (
        <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-900">
          <p className="font-semibold">{copy.historyUnavailableTitle}</p>
          <p className="mt-1">{error}</p>
        </div>
      ) : obsData ? (
        <div className="mt-5 space-y-4">
          {/* Compact Observation Timeline */}
          <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-forest-800">
                {obsData.field_name}
              </span>
              <span className="text-xs text-forest-700">
                {copy.sortedNewestLabel}
              </span>
            </div>

            <div className="space-y-2.5">
              {historySelection.observations.map((obs) => (
                <div
                  key={obs.id}
                  className="rounded-xl border border-warm-200 bg-warm-50 p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-forest-900">
                        {obs.observation_date}
                      </span>
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          obs.is_demo
                            ? "bg-limeaccent-400 text-forest-950"
                            : "bg-forest-900 text-warm-50"
                        }`}
                      >
                        {obs.is_demo ? copy.demoBadge : copy.realBadge}
                      </span>
                    </div>

                    <span className="text-xs font-semibold text-forest-950">
                      {getLocalizedGreennessLabel(obs.ndvi_avg, language)}
                    </span>
                  </div>

                  {/* Simple Greenness Bar */}
                  <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-warm-200">
                    <div
                      className={`agri-ndvi-bar-fill h-full rounded-full ${
                        obs.ndvi_avg === null
                          ? "bg-warm-200"
                          : obs.ndvi_avg >= 0.35
                            ? "bg-gradient-to-r from-forest-700 to-limeaccent-500"
                            : "bg-limeaccent-500"
                      }`}
                      style={{ width: getNdviBarWidth(obs.ndvi_avg) }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Expandable Detailed Chart & Technical Metrics */}
          <div>
            <button
              type="button"
              aria-expanded={showDetailedMetrics}
              onClick={() => setShowDetailedMetrics((prev) => !prev)}
              className="min-h-[44px] rounded-xl border border-warm-300 bg-white px-4 py-2.5 text-xs font-semibold text-forest-900 hover:bg-warm-100"
            >
              {showDetailedMetrics
                ? copy.hideChartAndMetrics
                : copy.showChartAndMetrics}
            </button>

            {showDetailedMetrics && (
              <div className="mt-4 space-y-4">
                <NdviTimeSeriesChart
                  observations={historySelection.chartObservations}
                  title={copy.chartTitle}
                  realLegend={copy.chartRealLegend}
                  demoLegend={copy.chartDemoLegend}
                />

                <div className="space-y-2">
                  {historySelection.observations.map((obs) => (
                    <div
                      key={`${obs.id}-tech`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-warm-200 bg-warm-50 px-3 py-2 text-xs text-forest-800"
                    >
                      <span className="font-mono font-semibold text-forest-900">
                        {obs.observation_date}
                      </span>
                      <div className="flex flex-wrap items-center gap-3">
                        <span>
                          NDVI:{" "}
                          <strong className="text-forest-950">
                            {formatNdvi(obs.ndvi_avg)}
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

                <div className="rounded-xl border border-warm-200 bg-warm-50 px-4 py-3 text-xs text-forest-900">
                  <p className="font-semibold">{copy.whatIsNdviHeading}</p>
                  <p className="mt-1 leading-relaxed text-forest-800">
                    {copy.whatIsNdviBody}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </section>
  );
}
