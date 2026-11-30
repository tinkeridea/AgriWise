"use client";

import { useCallback, useEffect, useState } from "react";
import {
  getFieldIntelligenceReport,
  type FarmerProfile,
  type FieldIntelligenceReport,
  type FieldRecord,
} from "@/lib/api";
import {
  buildFarmerFriendlyExplanation,
  type GreennessTrendCategory,
} from "@/lib/fieldReportExplanation";
import { getFieldHealthCopy } from "@/lib/fieldHealthLocalization";
import { VoicePlaybackController } from "@/lib/voicePlayback";

interface FieldIntelligenceReportSectionProps {
  activeFarmer: FarmerProfile | null;
  selectedField: FieldRecord | null;
}

const TREND_BADGE_STYLES: Record<GreennessTrendCategory, string> = {
  increased: "border-forest-700/30 bg-forest-100 text-forest-950",
  stable: "border-limeaccent-500/40 bg-limeaccent-100/70 text-forest-950",
  decreased: "border-amber-300 bg-amber-50 text-amber-950",
  insufficient: "border-warm-300 bg-warm-100 text-forest-900",
};

export default function FieldIntelligenceReportSection({
  activeFarmer,
  selectedField,
}: FieldIntelligenceReportSectionProps) {
  const [report, setReport] = useState<FieldIntelligenceReport | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [showTechnicalDetails, setShowTechnicalDetails] =
    useState<boolean>(false);
  const [ttsLoading, setTtsLoading] = useState<boolean>(false);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [ttsError, setTtsError] = useState<string | null>(null);
  const [playbackController] = useState(() => new VoicePlaybackController());

  useEffect(() => {
    return () => {
      playbackController.stop();
    };
  }, [playbackController]);

  const stopSpeaking = useCallback(() => {
    playbackController.stop();
    setTtsLoading(false);
    setIsSpeaking(false);
  }, [playbackController]);

  const loadReport = useCallback(async () => {
    stopSpeaking();
    if (!activeFarmer || !selectedField) {
      setReport(null);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await getFieldIntelligenceReport(
        selectedField.id,
        activeFarmer.id
      );
      setReport(data);
    } catch (err) {
      setReport(null);
      setError(
        err instanceof Error
          ? err.message
          : "Field intelligence report is unavailable right now."
      );
    } finally {
      setLoading(false);
    }
  }, [activeFarmer, selectedField, stopSpeaking]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const language = activeFarmer?.preferred_language ?? "Hinglish";
  const copy = getFieldHealthCopy(language);
  const selectedFieldLabel = selectedField
    ? `${selectedField.name} (${selectedField.crop_name})`
    : null;

  function handleSpeakExplanation(voiceText: string) {
    if (!voiceText.trim()) return;
    setTtsError(null);
    void playbackController.play(voiceText, language, {
      onLoading: () => {
        setTtsLoading(true);
        setIsSpeaking(false);
      },
      onStart: () => {
        setTtsLoading(false);
        setIsSpeaking(true);
      },
      onEnd: () => {
        setTtsLoading(false);
        setIsSpeaking(false);
      },
      onError: (msg) => {
        setTtsLoading(false);
        setIsSpeaking(false);
        setTtsError(msg);
      },
    });
  }

  const badgeLabel = !report
    ? null
    : report.data_mode === "real"
      ? copy.realBadge
      : report.data_mode === "demo"
        ? copy.demoBadge
        : copy.unavailableBadge;

  const badgeClass = !report
    ? ""
    : report.data_mode === "real"
      ? "bg-forest-900 text-warm-50"
      : report.data_mode === "demo"
        ? "bg-limeaccent-400 text-forest-950"
        : "bg-warm-200 text-forest-900";

  const explanation = report
    ? buildFarmerFriendlyExplanation(report, language)
    : null;

  return (
    <section
      id="field-intelligence-report"
      className="agri-surface-ivory overflow-x-hidden rounded-3xl p-4 sm:p-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-warm-100 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold text-forest-950">
              {copy.summaryTitle}
            </h2>
            {badgeLabel && (
              <span
                className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badgeClass}`}
              >
                {badgeLabel}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-sm text-forest-800">
            {copy.summarySubtitle(selectedFieldLabel)}
          </p>
        </div>

        <button
          type="button"
          disabled={!selectedField || loading}
          onClick={loadReport}
          className="min-h-[44px] rounded-xl border border-warm-200 bg-warm-50 px-4 py-2 text-xs font-semibold text-forest-900 hover:bg-warm-100 disabled:opacity-50"
        >
          {loading ? copy.refreshingButton : copy.refreshButton}
        </button>
      </div>

      {!selectedField ? (
        <div className="mt-5 rounded-2xl border border-dashed border-warm-200 bg-warm-50 p-6 text-center text-sm text-forest-800">
          {copy.selectFieldPrompt}
        </div>
      ) : loading && !report ? (
        <div className="mt-5 rounded-2xl border border-warm-200 bg-warm-50 p-6 text-center text-sm text-forest-700">
          {copy.loadingReport}
        </div>
      ) : error ? (
        <div className="mt-5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <p className="font-semibold">{copy.reportErrorTitle}</p>
          <p className="mt-1 text-xs">{error}</p>
        </div>
      ) : report && explanation ? (
        <div className="mt-5 space-y-4">
          {/* Farmer-first summary + visual trend indicator */}
          <div className="rounded-2xl border border-warm-200 bg-warm-50 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span
                className={`inline-flex items-center rounded-full border px-3.5 py-1 text-sm font-bold ${TREND_BADGE_STYLES[explanation.category]}`}
              >
                {explanation.trendLabel}
              </span>
              {report.latest_observation_date && (
                <span className="text-xs font-medium text-forest-700">
                  {copy.latestObservationPrefix} {report.latest_observation_date}
                </span>
              )}
            </div>

            <p className="mt-4 text-base font-semibold leading-relaxed text-forest-950 sm:text-lg">
              {explanation.summary}
            </p>

            <div className="mt-4 rounded-xl border border-limeaccent-500/35 bg-limeaccent-100/50 p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-forest-900">
                {copy.nextStepHeading}
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-forest-950">
                {explanation.nextStep}
              </p>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={ttsLoading}
                onClick={() =>
                  isSpeaking
                    ? stopSpeaking()
                    : handleSpeakExplanation(explanation.voiceText)
                }
                className={`min-h-[44px] rounded-xl px-4 py-2.5 text-sm font-semibold shadow-sm transition ${
                  isSpeaking
                    ? "bg-red-600 text-white hover:bg-red-700"
                    : "bg-forest-900 text-warm-50 hover:bg-forest-800"
                } disabled:opacity-60`}
              >
                {ttsLoading
                  ? copy.preparingAudioButton
                  : isSpeaking
                    ? copy.stopAudioButton
                    : copy.listenButton}
              </button>

              <button
                type="button"
                aria-expanded={showTechnicalDetails}
                onClick={() => setShowTechnicalDetails((prev) => !prev)}
                className="min-h-[44px] rounded-xl border border-warm-300 bg-white px-4 py-2.5 text-xs font-semibold text-forest-900 hover:bg-warm-100"
              >
                {showTechnicalDetails
                  ? copy.hideTechnicalDetails
                  : copy.showTechnicalDetails}
              </button>
            </div>
            {ttsError && (
              <p className="mt-2 text-xs text-red-700">{ttsError}</p>
            )}
          </div>

          {/* Expandable Technical Details */}
          {showTechnicalDetails && (
            <div className="space-y-4 rounded-2xl border border-warm-200 bg-warm-50/70 p-4 sm:p-5">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="agri-surface-forest rounded-xl p-3.5 text-warm-50">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-limeaccent-400">
                    Latest NDVI
                  </p>
                  <p className="mt-1 text-xl font-bold">
                    {report.latest_ndvi !== null
                      ? report.latest_ndvi.toFixed(4)
                      : "Unavailable"}
                  </p>
                  <p className="mt-0.5 text-[11px] text-sage-200">
                    Date: {report.latest_observation_date ?? "N/A"}
                  </p>
                </div>

                <div className="rounded-xl border border-warm-200 bg-white p-3.5">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-forest-700">
                    Previous NDVI
                  </p>
                  <p className="mt-1 text-xl font-bold text-forest-950">
                    {report.previous_ndvi !== null
                      ? report.previous_ndvi.toFixed(4)
                      : "N/A"}
                  </p>
                  <p className="mt-0.5 text-[11px] text-forest-700">
                    Date: {report.previous_observation_date ?? "Single pass"}
                  </p>
                </div>

                <div className="rounded-xl border border-warm-200 bg-white p-3.5">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-forest-700">
                    NDVI Change
                  </p>
                  <p className="mt-1 text-xl font-bold text-forest-950">
                    {report.ndvi_change_abs !== null
                      ? `${report.ndvi_change_abs > 0 ? "+" : ""}${report.ndvi_change_abs.toFixed(4)}`
                      : "N/A"}
                  </p>
                  <p className="mt-0.5 text-[11px] text-forest-700">
                    {report.ndvi_change_pct !== null
                      ? `${report.ndvi_change_pct > 0 ? "+" : ""}${report.ndvi_change_pct.toFixed(2)}% vs previous`
                      : "Percentage unavailable"}
                  </p>
                </div>

                <div className="rounded-xl border border-warm-200 bg-white p-3.5">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-forest-700">
                    Provenance & Cloud
                  </p>
                  <p className="mt-1 text-xs font-semibold text-forest-950">
                    {report.source ?? "Unknown"}
                  </p>
                  <p className="mt-0.5 text-[11px] text-forest-700">
                    Method: {report.computation_method ?? "N/A"} ·{" "}
                    {report.data_mode === "real"
                      ? `${report.valid_real_observations_count} real obs`
                      : `${report.valid_demo_observations_count} demo obs`}
                  </p>
                  <p className="mt-0.5 text-[11px] text-forest-700">
                    {report.cloud_cover_pct !== null
                      ? `Cloud cover: ${report.cloud_cover_pct.toFixed(2)}%`
                      : "Cloud cover unavailable"}
                  </p>
                </div>
              </div>

              <p className="text-xs text-forest-800">{report.interpretation}</p>
            </div>
          )}

          <div className="rounded-lg border border-warm-200 bg-warm-100 px-4 py-3 text-xs text-forest-900">
            <strong>{copy.importantNoteLabel}</strong> {copy.simpleSafetyNote}
          </div>
        </div>
      ) : null}
    </section>
  );
}
