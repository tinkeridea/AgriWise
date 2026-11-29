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
} from "@/lib/api";
import { selectPrimaryObservation } from "@/lib/observationSelection";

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

function getNdviBadgeLabel(ndvi: number | null): string {
  if (ndvi === null) return "Unavailable";
  if (ndvi < 0.15) return "Very Low Greenness";
  if (ndvi < 0.35) return "Low Greenness";
  if (ndvi < 0.6) return "Moderate Greenness";
  return "High Greenness";
}

function formatNdvi(value: number | null): string {
  return value === null ? "Unavailable" : value.toFixed(2);
}

function NdviTimeSeriesChart({
  observations,
}: {
  observations: FieldObservation[];
}) {
  const points = [...observations]
    .filter((obs) => obs.ndvi_avg !== null)
    .sort((a, b) => a.observation_date.localeCompare(b.observation_date));

  if (points.length === 0) {
    return null;
  }

  const width = 640;
  const height = 180;
  const padX = 36;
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
    <div className="rounded-xl border border-warm-200 bg-warm-50 p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-forest-800">
          NDVI Time-Series (0.0 – 1.0)
        </h3>
        <div className="flex items-center gap-3 text-[11px] text-forest-700">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-forest-900" />
            Real Satellite
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-limeaccent-500" />
            Demo
          </span>
        </div>
      </div>
      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-44 w-full min-w-[360px]"
          role="img"
          aria-label="NDVI time-series chart"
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
  onSelectFieldId,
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
        setFetchMessage(
          "No cloud-free Sentinel-2 scenes were found in the last 30 days."
        );
      } else {
        setFetchMessage(
          `Fetched ${res.saved_count} real Sentinel-2 observation(s) (${res.acquisition_dates.join(", ")}).`
        );
        await loadObservations();
      }
    } catch (err) {
      setFetchError(
        err instanceof Error
          ? err.message
          : "Failed to fetch Sentinel-2 satellite data."
      );
    } finally {
      setFetchingSatellite(false);
    }
  }, [activeFarmer, selectedField, loadObservations]);

  const {
    latest,
    hasRealObservations,
  } = selectPrimaryObservation(obsData?.observations ?? []);
  const latestRealObservation: FieldObservation | null = hasRealObservations
    ? latest
    : null;
  const effectiveProvider = obsData?.provider_status ?? providerStatus;

  return (
    <section
      id="vegetation-intelligence"
      className="agri-surface-ivory rounded-3xl p-6 sm:p-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-warm-100 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-forest-900">
              Vegetation Intelligence (NDVI)
            </h2>
            {obsData && (
              <span
                className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  obsData.is_demo
                    ? "bg-limeaccent-400 text-forest-950"
                    : "bg-forest-900 text-warm-50"
                }`}
              >
                {obsData.is_demo
                  ? "DEMO DATA (Simulated)"
                  : obsData.data_mode === "mixed"
                    ? "MIXED (Real + Demo)"
                    : "CALCULATED / REAL DATA"}
              </span>
            )}
          </div>
          <p className="text-xs text-forest-700">
            Field-level vegetation greenness from past observation dates (never
            live).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {fields.length > 0 && (
            <select
              aria-label="Select field for vegetation observations"
              value={selectedField?.id ?? ""}
              onChange={(e) => onSelectFieldId(e.target.value)}
              className="rounded-lg border border-warm-200 bg-warm-50 px-3 py-1.5 text-xs font-medium text-forest-900"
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
            disabled={!selectedField || loading || fetchingSatellite}
            onClick={loadObservations}
            className="rounded-lg border border-warm-200 bg-warm-50 px-3.5 py-1.5 text-xs font-semibold text-forest-900 hover:bg-warm-100 disabled:opacity-50"
          >
            {loading ? "Loading..." : "Reload List"}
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
            className="rounded-lg bg-forest-900 px-3.5 py-1.5 text-xs font-semibold text-warm-50 hover:bg-forest-800 disabled:opacity-50"
          >
            {fetchingSatellite
              ? "Fetching Sentinel-2..."
              : "Refresh Satellite Data"}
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

      {/* Satellite Service Status Banner */}
      {effectiveProvider && (
        <div
          className={`mt-4 rounded-lg border px-4 py-3 text-xs ${
            hasRealObservations || effectiveProvider.enabled
              ? "border-forest-700/30 bg-forest-100 text-forest-950"
              : "border-warm-200 bg-warm-100 text-forest-900"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">
              {hasRealObservations && latestRealObservation
                ? `Satellite imagery available — latest observation: ${latestRealObservation.observation_date}`
                : effectiveProvider.enabled
                  ? "Satellite Service Connected"
                  : "Live Satellite Feed Not Connected"}
            </span>
            <span className="rounded bg-white px-2 py-0.5 text-[11px] font-medium text-forest-800">
              {hasRealObservations
                ? "REAL SATELLITE DATA"
                : effectiveProvider.enabled
                  ? "Real Satellite Mode"
                  : "Demo Observations Only"}
            </span>
          </div>
          <p className="mt-1 text-forest-800">
            {hasRealObservations
              ? "Satellite imagery is collected periodically on satellite pass dates (not continuously live), with cloud quality filtering."
              : effectiveProvider.enabled
                ? "Satellite observations use recorded pass dates and cloud quality filtering."
                : "Real satellite imagery is not connected yet. Any sample readings shown below are clearly marked as DEMO DATA and are not real satellite measurements."}
          </p>
        </div>
      )}

      {!selectedField ? (
        <div className="mt-5 rounded-xl border border-dashed border-warm-200 bg-warm-50 p-6 text-center">
          <p className="text-sm font-medium text-forest-900">
            Select or register a field above to view vegetation observations.
          </p>
          <p className="mt-1 text-xs text-forest-700">
            Observations are linked to each registered field boundary.
          </p>
        </div>
      ) : loading ? (
        <p className="mt-5 text-xs text-forest-700">
          Loading vegetation observations for {selectedField.name}...
        </p>
      ) : error ? (
        <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-900">
          <p className="font-semibold">Observations Unavailable</p>
          <p className="mt-1">{error}</p>
        </div>
      ) : obsData ? (
        <div className="mt-5 space-y-5">
          {/* Latest Observation Summary */}
          {latest && (
            <div className="grid gap-4 sm:grid-cols-4">
              <div className="agri-surface-forest rounded-2xl p-4 text-warm-50">
                <p className="text-[11px] font-medium uppercase tracking-wide text-limeaccent-400">
                  Latest Observation Date
                </p>
                <p className="mt-1.5 text-xl font-bold">
                  {latest.observation_date}
                </p>
                <p className="mt-1 text-[11px] text-sage-200">
                  Recorded date (not live)
                </p>
              </div>

              <div className="agri-sage-inset rounded-2xl p-4">
                <p className="text-[11px] font-medium uppercase tracking-wide text-forest-700">
                  Average NDVI
                </p>
                <p className="mt-1.5 text-xl font-bold text-forest-950">
                  {formatNdvi(latest.ndvi_avg)}
                </p>
                <p className="mt-1 text-[11px] text-forest-700">
                  {latest.ndvi_min !== null && latest.ndvi_max !== null
                    ? `Range: ${latest.ndvi_min.toFixed(2)} – ${latest.ndvi_max.toFixed(2)}`
                    : getNdviBadgeLabel(latest.ndvi_avg)}
                </p>
              </div>

              <div className="agri-earth-inset rounded-2xl p-4">
                <p className="text-[11px] font-medium uppercase tracking-wide text-forest-700">
                  Cloud / Data Quality
                </p>
                <p className="mt-1.5 text-sm font-semibold text-forest-950">
                  {latest.data_quality ?? "Not reported"}
                </p>
                <p className="mt-1 text-[11px] text-forest-700">
                  {latest.cloud_cover_pct !== null
                    ? `Cloud cover: ${latest.cloud_cover_pct.toFixed(1)}%`
                    : "Cloud percentage unavailable"}
                </p>
              </div>

              <div className="agri-sage-inset rounded-2xl p-4">
                <p className="text-[11px] font-medium uppercase tracking-wide text-forest-700">
                  Source &amp; Status
                </p>
                <p className="mt-1.5 text-xs font-semibold text-forest-950">
                  {latest.source}
                </p>
                <p className="mt-1.5">
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      latest.is_demo
                        ? "bg-limeaccent-400 text-forest-950"
                        : "bg-forest-100 text-forest-900"
                    }`}
                  >
                    {latest.is_demo ? "DEMO DATA" : "REAL SATELLITE DATA"}
                  </span>
                </p>
              </div>
            </div>
          )}

          {/* Farmer-friendly Vegetation Condition Explanation */}
          {latest && (
            <div className="rounded-xl border border-limeaccent-500/40 bg-limeaccent-100/60 p-4 text-forest-950">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-forest-900">
                  What this observation shows ({latest.observation_date})
                </p>
                <span className="rounded-full bg-forest-900 px-2.5 py-0.5 text-[11px] font-semibold text-limeaccent-400">
                  {getNdviBadgeLabel(latest.ndvi_avg)}
                </span>
              </div>
              <p className="mt-1.5 text-sm text-forest-950">
                {latest.condition_summary}
              </p>
            </div>
          )}

          {/* Observation History / Trend */}
          <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-forest-900">
                Observation History &amp; Greenness Trend ({obsData.field_name})
              </h3>
              <span className="text-xs text-forest-700">
                Sorted newest to oldest
              </span>
            </div>

            <div className="space-y-2.5">
              {obsData.observations.map((obs) => (
                <div
                  key={obs.id}
                  className="rounded-lg border border-warm-200 bg-warm-50 p-3.5"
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
                        {obs.is_demo ? "DEMO DATA" : "Real / Calculated"}
                      </span>
                      <span className="text-xs text-forest-700">
                        {obs.source}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-forest-800">
                      <span>
                        NDVI:{" "}
                        <strong className="text-forest-950">
                          {formatNdvi(obs.ndvi_avg)}
                        </strong>
                      </span>
                      {obs.cloud_cover_pct !== null && (
                        <span>Cloud: {obs.cloud_cover_pct.toFixed(1)}%</span>
                      )}
                      {obs.data_quality && (
                        <span className="rounded bg-white px-2 py-0.5 text-[11px] font-medium text-forest-800">
                          {obs.data_quality}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Simple NDVI greenness bar */}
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

                  <p className="mt-2 text-xs text-forest-800">
                    {obs.condition_summary}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* NDVI Time-Series Chart */}
          <NdviTimeSeriesChart observations={obsData.observations} />

          {/* Simple Hindi/Hinglish NDVI Explanation */}
          <div className="rounded-xl border border-warm-200 bg-warm-50 px-4 py-3 text-xs text-forest-900">
            <p className="font-semibold">
              NDVI kya hai? (सरल जानकारी):
            </p>
            <p className="mt-1 text-forest-800">
              NDVI satellite se dikhne wali khet ki hariyali (vegetation
              greenness) ka ek number hai (0 se 1 ke beech). Zyada number ka
              matlab khet mein hariyali zyada hai, aur kam number ka matlab
              hariyali kam hai. Yeh kisi bimari ya fasal ki final halat ki
              pakki jaanch nahi hai — khet mein jaakar khud dekhna zaroori hai.
            </p>
          </div>

          {/* Accuracy & Safety Disclaimer */}
          <div className="rounded-lg border border-warm-200 bg-warm-100 px-4 py-3 text-xs text-forest-900">
            <strong>Important Interpretation Note:</strong>{" "}
            {obsData.safety_disclaimer}
          </div>
        </div>
      ) : null}
    </section>
  );
}
