"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import {
  createField,
  deleteField,
  updateField,
  type AreaUnit,
  type FarmerProfile,
  type FieldRecord,
} from "@/lib/api";
import {
  geoJSONPolygonToPoints,
  pointsToGeoJSONPolygon,
  type LatLngPoint,
} from "@/lib/geo";

const FieldMapEditor = dynamic(
  () => import("@/components/FieldMapEditor"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-72 items-center justify-center rounded-xl border border-warm-200 bg-warm-100 text-xs text-forest-700">
        Loading interactive map...
      </div>
    ),
  }
);

interface MyFieldsSectionProps {
  activeFarmer: FarmerProfile | null;
  fields: FieldRecord[];
  loading: boolean;
  error: string | null;
  onFieldsChanged: () => Promise<void>;
  selectedFieldId?: string | null;
  onSelectFieldForVegetation?: (fieldId: string) => void;
}

const IRRIGATION_OPTIONS = [
  "Canal",
  "Tubewell / Borewell",
  "Drip Irrigation",
  "Sprinkler",
  "Rainfed",
  "Other",
];

export default function MyFieldsSection({
  activeFarmer,
  fields,
  loading,
  error,
  onFieldsChanged,
  selectedFieldId,
  onSelectFieldForVegetation,
}: MyFieldsSectionProps) {
  const [showForm, setShowForm] = useState(false);
  const [editingField, setEditingField] = useState<FieldRecord | null>(null);
  const [inspectingField, setInspectingField] = useState<FieldRecord | null>(
    null
  );

  const [name, setName] = useState("");
  const [cropName, setCropName] = useState("");
  const [sowingDate, setSowingDate] = useState("2026-11-01");
  const [irrigationSource, setIrrigationSource] = useState("Canal");
  const [areaUnit, setAreaUnit] = useState<AreaUnit>("acres");
  const [points, setPoints] = useState<LatLngPoint[]>([]);
  const [confirmed, setConfirmed] = useState(false);

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  function openCreateForm() {
    setEditingField(null);
    setInspectingField(null);
    setName("");
    setCropName("");
    setSowingDate("2026-11-01");
    setIrrigationSource("Canal");
    setAreaUnit("acres");
    setPoints([]);
    setConfirmed(false);
    setFormError(null);
    setShowForm(true);
  }

  function openEditForm(field: FieldRecord) {
    setEditingField(field);
    setInspectingField(null);
    setName(field.name);
    setCropName(field.crop_name);
    setSowingDate(field.sowing_date);
    setIrrigationSource(field.irrigation_source);
    setAreaUnit(field.area_unit);
    setPoints(geoJSONPolygonToPoints(field.boundary_geojson));
    setConfirmed(false);
    setFormError(null);
    setShowForm(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!activeFarmer) return;
    if (points.length < 3) {
      setFormError("Please draw at least 3 corners on the map.");
      return;
    }
    if (!confirmed) {
      setFormError(
        "Please check the confirmation box to confirm the field boundary."
      );
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      const boundary_geojson = pointsToGeoJSONPolygon(points);
      if (editingField) {
        await updateField(editingField.id, {
          farmer_id: activeFarmer.id,
          name,
          crop_name: cropName,
          sowing_date: sowingDate,
          irrigation_source: irrigationSource,
          area_unit: areaUnit,
          boundary_geojson,
          boundary_confirmed: confirmed,
        });
      } else {
        await createField({
          farmer_id: activeFarmer.id,
          name,
          crop_name: cropName,
          sowing_date: sowingDate,
          irrigation_source: irrigationSource,
          area_unit: areaUnit,
          boundary_geojson,
          boundary_confirmed: confirmed,
        });
      }
      await onFieldsChanged();
      setShowForm(false);
      setEditingField(null);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Failed to save field."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(field: FieldRecord) {
    if (!activeFarmer) return;
    await deleteField(field.id, activeFarmer.id);
    if (inspectingField?.id === field.id) {
      setInspectingField(null);
    }
    await onFieldsChanged();
  }

  return (
    <section className="agri-surface-ivory rounded-3xl p-6 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-warm-100 pb-4">
        <div>
          <h2 className="text-base font-semibold text-forest-900">My Fields</h2>
          <p className="text-xs text-forest-700">
            Register and manage farm plots with saved map boundaries for{" "}
            <span className="font-semibold text-forest-900">
              {activeFarmer?.name ?? "your farm"}
            </span>
            .
          </p>
        </div>

        <button
          type="button"
          disabled={!activeFarmer}
          onClick={() => (showForm ? setShowForm(false) : openCreateForm())}
          className="rounded-lg bg-limeaccent-400 px-4 py-2 text-xs font-semibold text-forest-950 transition hover:bg-limeaccent-500 disabled:opacity-50"
        >
          {showForm ? "Close Registration" : "+ Register Field"}
        </button>
      </div>

      {error && (
        <p className="mt-4 rounded-lg bg-warm-100 px-3 py-2 text-xs text-forest-900">
          {error}
        </p>
      )}

      {/* Field Registration / Edit Workflow */}
      {showForm && activeFarmer && (
        <form
          onSubmit={handleSubmit}
          className="mt-5 space-y-5 rounded-xl border border-forest-800/15 bg-warm-50 p-5"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-forest-900">
              {editingField
                ? `Edit Field: ${editingField.name}`
                : "Register New Field"}
            </h3>
            <span className="rounded bg-forest-100 px-2 py-0.5 text-[11px] font-medium text-forest-800">
              Map Boundary
            </span>
          </div>

          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {formError}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label className="block text-xs font-medium text-forest-800">
                Field Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. North Canal Plot"
                className="mt-1 w-full rounded-lg border border-warm-200 bg-white px-3 py-2 text-sm text-forest-900 focus:border-forest-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-forest-800">
                Crop Name *
              </label>
              <input
                type="text"
                required
                value={cropName}
                onChange={(e) => setCropName(e.target.value)}
                placeholder="e.g. Wheat"
                className="mt-1 w-full rounded-lg border border-warm-200 bg-white px-3 py-2 text-sm text-forest-900 focus:border-forest-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-forest-800">
                Sowing Date *
              </label>
              <input
                type="date"
                required
                value={sowingDate}
                onChange={(e) => setSowingDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-warm-200 bg-white px-3 py-2 text-sm text-forest-900 focus:border-forest-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-forest-800">
                Irrigation Source *
              </label>
              <select
                value={irrigationSource}
                onChange={(e) => setIrrigationSource(e.target.value)}
                className="mt-1 w-full rounded-lg border border-warm-200 bg-white px-3 py-2 text-sm text-forest-900 focus:border-forest-700 focus:outline-none"
              >
                {IRRIGATION_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-forest-800">
                Area Unit *
              </label>
              <select
                value={areaUnit}
                onChange={(e) => setAreaUnit(e.target.value as AreaUnit)}
                className="mt-1 w-full rounded-lg border border-warm-200 bg-white px-3 py-2 text-sm text-forest-900 focus:border-forest-700 focus:outline-none"
              >
                <option value="acres">Acres</option>
                <option value="hectares">Hectares</option>
              </select>
            </div>
          </div>

          <FieldMapEditor
            points={points}
            onChange={setPoints}
            confirmed={confirmed}
            onConfirmChange={setConfirmed}
            areaUnit={areaUnit}
          />

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingField(null);
              }}
              className="rounded-lg border border-warm-200 bg-white px-4 py-2 text-xs font-medium text-forest-800 hover:bg-warm-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !confirmed || points.length < 3}
              className="rounded-lg bg-forest-900 px-4 py-2 text-xs font-semibold text-warm-50 hover:bg-forest-800 disabled:opacity-50"
            >
              {saving
                ? "Saving..."
                : editingField
                  ? "Update Field"
                  : "Confirm & Save Field"}
            </button>
          </div>
        </form>
      )}

      {/* Registered Fields List */}
      <div className="mt-5">
        {loading ? (
          <p className="text-xs text-forest-700">Loading registered fields...</p>
        ) : fields.length === 0 ? (
          <div className="rounded-xl border border-dashed border-warm-200 bg-warm-50 p-6 text-center">
            <p className="text-sm font-medium text-forest-900">
              No fields registered yet for this farmer.
            </p>
            <p className="mt-1 text-xs text-forest-700">
              Click <strong>+ Register Field</strong> above to draw your field
              boundary on the map and save it.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-warm-200 text-xs uppercase tracking-wider text-forest-700">
                  <th className="py-2.5 pr-4">Field Name</th>
                  <th className="py-2.5 pr-4">Crop</th>
                  <th className="py-2.5 pr-4">Sowing Date</th>
                  <th className="py-2.5 pr-4">Irrigation</th>
                  <th className="py-2.5 pr-4">Area</th>
                  <th className="py-2.5 pr-4">Boundary</th>
                  <th className="py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-warm-100">
                {fields.map((field) => (
                  <tr key={field.id} className="hover:bg-warm-50">
                    <td className="py-3 pr-4 font-semibold text-forest-900">
                      {field.name}
                    </td>
                    <td className="py-3 pr-4 text-forest-800">
                      {field.crop_name}
                    </td>
                    <td className="py-3 pr-4 text-forest-800">
                      {field.sowing_date}
                    </td>
                    <td className="py-3 pr-4 text-forest-800">
                      {field.irrigation_source}
                    </td>
                    <td className="py-3 pr-4 text-forest-900">
                      <span className="font-medium">
                        {field.reported_area.toFixed(2)} {field.area_unit}
                      </span>
                      <span className="block text-[11px] text-forest-700">
                        ({field.calculated_area_hectares.toFixed(2)} ha /{" "}
                        {field.calculated_area_acres.toFixed(2)} ac)
                      </span>
                    </td>
                    <td className="py-3 pr-4">
                      <span className="inline-flex rounded-full bg-limeaccent-100 px-2.5 py-0.5 text-xs font-semibold text-forest-900">
                        Confirmed
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        {onSelectFieldForVegetation && (
                          <button
                            type="button"
                            onClick={() => onSelectFieldForVegetation(field.id)}
                            className={`rounded border px-2.5 py-1 text-xs font-medium ${
                              selectedFieldId === field.id
                                ? "border-forest-900 bg-forest-900 text-warm-50"
                                : "border-limeaccent-500/60 bg-limeaccent-100 text-forest-950 hover:bg-limeaccent-400"
                            }`}
                          >
                            {selectedFieldId === field.id
                              ? "Viewing NDVI"
                              : "View NDVI"}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setInspectingField(
                              inspectingField?.id === field.id ? null : field
                            )
                          }
                          className="rounded border border-warm-200 bg-warm-50 px-2.5 py-1 text-xs font-medium text-forest-900 hover:bg-warm-100"
                        >
                          {inspectingField?.id === field.id
                            ? "Hide Map"
                            : "View Map"}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditForm(field)}
                          className="rounded border border-warm-200 bg-warm-50 px-2.5 py-1 text-xs font-medium text-forest-900 hover:bg-warm-100"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(field)}
                          className="rounded border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-800 hover:bg-red-100"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Read-only Map Preview for Selected Field */}
      {inspectingField && !showForm && (
        <div className="agri-sage-inset mt-5 rounded-2xl p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-forest-900">
              {inspectingField.name} — Saved Field Boundary
            </h3>
            <button
              type="button"
              onClick={() => setInspectingField(null)}
              className="text-xs font-medium text-forest-700 hover:text-forest-900"
            >
              Close
            </button>
          </div>
          <FieldMapEditor
            points={geoJSONPolygonToPoints(inspectingField.boundary_geojson)}
            onChange={() => {}}
            confirmed={inspectingField.boundary_confirmed}
            onConfirmChange={() => {}}
            areaUnit={inspectingField.area_unit}
            readOnly
          />
        </div>
      )}
    </section>
  );
}
