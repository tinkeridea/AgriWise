"use client";

import type {
  FieldObservationsResponse,
  FieldRecord,
} from "@/lib/api";

interface FarmHistorySectionProps {
  fields: FieldRecord[];
  selectedField: FieldRecord | null;
  onSelectFieldId: (fieldId: string) => void;
  observations: FieldObservationsResponse | null;
  loading: boolean;
  error: string | null;
}

export default function FarmHistorySection({
  fields,
  selectedField,
  onSelectFieldId,
  observations,
  loading,
  error,
}: FarmHistorySectionProps) {
  return (
    <div className="space-y-6 agri-card-enter">
      <section className="agri-surface-ivory rounded-3xl p-6 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-warm-100 pb-4">
          <div>
            <h2 className="text-base font-semibold text-forest-900">
              Field Observation &amp; Farm History
            </h2>
            <p className="text-xs text-forest-700">
              Past vegetation observations and registered field activity sorted
              by date.
            </p>
          </div>

          {fields.length > 0 && (
            <select
              aria-label="Select field for history"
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
        </div>

        <div className="mt-4 rounded-lg border border-warm-200 bg-warm-50 px-4 py-2.5 text-xs text-forest-800">
          Voice assistant questions are not saved automatically unless you opt
          in when asking a question in <strong>Ask AgriWise</strong>.
        </div>

        {!selectedField ? (
          <div className="mt-5 rounded-xl border border-dashed border-warm-200 bg-warm-50 p-6 text-center text-xs text-forest-700">
            Register a field in <strong>My Fields</strong> to start viewing
            observation history.
          </div>
        ) : loading ? (
          <p className="mt-5 text-xs text-forest-700">
            Loading observation history...
          </p>
        ) : error ? (
          <div className="mt-5 rounded-xl border border-warm-200 bg-warm-50 p-4 text-xs text-forest-800">
            {error}
          </div>
        ) : observations && observations.observations.length > 0 ? (
          <div className="mt-5 space-y-3">
            {observations.observations.map((obs) => (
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
                      {obs.is_demo ? "DEMO DATA" : "Real / Calculated"}
                    </span>
                    <span className="text-xs text-forest-700">{obs.source}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-forest-800">
                    <span>
                      NDVI:{" "}
                      <strong>
                        {obs.ndvi_avg !== null
                          ? obs.ndvi_avg.toFixed(2)
                          : "Unavailable"}
                      </strong>
                    </span>
                    {obs.cloud_cover_pct !== null && (
                      <span>Cloud: {obs.cloud_cover_pct.toFixed(1)}%</span>
                    )}
                  </div>
                </div>
                <p className="mt-2 text-xs text-forest-800">
                  {obs.condition_summary}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-5 text-xs text-forest-700">
            No historical observations recorded for this field.
          </p>
        )}
      </section>

      {fields.length > 0 && (
        <section className="agri-surface-sage rounded-3xl p-6 sm:p-7">
          <h3 className="text-sm font-semibold text-forest-900">
            Registered Fields Log
          </h3>
          <div className="mt-3 space-y-2.5">
            {fields.map((field) => (
              <div
                key={field.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-warm-200 bg-warm-50 px-4 py-3 text-xs"
              >
                <div>
                  <span className="font-semibold text-forest-900">
                    {field.name}
                  </span>{" "}
                  <span className="text-forest-700">
                    · {field.crop_name} · {field.reported_area.toFixed(2)}{" "}
                    {field.area_unit}
                  </span>
                </div>
                <span className="text-forest-700">
                  Sown {field.sowing_date}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
