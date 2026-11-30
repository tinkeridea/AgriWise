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
import {
  AREA_UNIT_ENUM_VALUES,
  getAreaUnitLabel,
  getIrrigationLabel,
  getMyFieldsCopy,
  IRRIGATION_ENUM_VALUES,
} from "@/lib/stage4Localization";

const FieldMapEditor = dynamic(
  () => import("@/components/FieldMapEditor"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-72 items-center justify-center rounded-xl border border-warm-200 bg-warm-100 text-xs text-forest-700">
        ...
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

export default function MyFieldsSection({
  activeFarmer,
  fields,
  loading,
  error,
  onFieldsChanged,
  selectedFieldId,
  onSelectFieldForVegetation,
}: MyFieldsSectionProps) {
  const language = activeFarmer?.preferred_language;
  const copy = getMyFieldsCopy(language);

  const [showForm, setShowForm] = useState(false);
  const [editingField, setEditingField] = useState<FieldRecord | null>(null);
  const [inspectingField, setInspectingField] = useState<FieldRecord | null>(
    null
  );
  const [pendingDeleteField, setPendingDeleteField] =
    useState<FieldRecord | null>(null);

  const [name, setName] = useState("");
  const [cropName, setCropName] = useState("");
  const [sowingDate, setSowingDate] = useState("2026-11-01");
  const [irrigationSource, setIrrigationSource] = useState("Canal");
  const [areaUnit, setAreaUnit] = useState<AreaUnit>("acres");
  const [points, setPoints] = useState<LatLngPoint[]>([]);
  const [confirmed, setConfirmed] = useState(false);

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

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
      setFormError(copy.missingCornersError);
      return;
    }
    if (!confirmed) {
      setFormError(copy.missingConfirmationError);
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
        err instanceof Error && err.message ? err.message : copy.saveErrorFallback
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!activeFarmer || !pendingDeleteField) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteField(pendingDeleteField.id, activeFarmer.id);
      if (inspectingField?.id === pendingDeleteField.id) {
        setInspectingField(null);
      }
      if (editingField?.id === pendingDeleteField.id) {
        setEditingField(null);
        setShowForm(false);
      }
      setPendingDeleteField(null);
      await onFieldsChanged();
    } catch {
      setDeleteError(copy.deleteErrorFallback);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section className="agri-surface-ivory overflow-x-hidden rounded-3xl p-4 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-warm-100 pb-4">
        <div>
          <h2 className="text-lg font-bold text-forest-950">{copy.title}</h2>
          <p className="text-xs text-forest-700">
            {copy.subtitlePrefix}{" "}
            <span className="font-semibold text-forest-900">
              {activeFarmer?.name ?? copy.defaultFarmLabel}
            </span>
            .
          </p>
        </div>

        <button
          type="button"
          disabled={!activeFarmer}
          onClick={() => (showForm ? setShowForm(false) : openCreateForm())}
          className="min-h-[44px] rounded-xl bg-limeaccent-400 px-4 py-2.5 text-xs font-semibold text-forest-950 transition hover:bg-limeaccent-500 disabled:opacity-50"
        >
          {showForm ? copy.closeFormButton : copy.registerFieldButton}
        </button>
      </div>

      {error && (
        <p className="mt-4 rounded-lg bg-warm-100 px-3 py-2 text-xs text-forest-900">
          {error}
        </p>
      )}

      {deleteError && (
        <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900">
          {deleteError}
        </div>
      )}

      {/* Field Registration / Edit Workflow */}
      {showForm && activeFarmer && (
        <form
          onSubmit={handleSubmit}
          className="mt-5 space-y-5 rounded-xl border border-forest-800/15 bg-warm-50 p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-forest-900">
              {editingField
                ? copy.editFormTitle(editingField.name)
                : copy.createFormTitle}
            </h3>
            <span className="rounded bg-forest-100 px-2 py-0.5 text-[11px] font-medium text-forest-800">
              {copy.mapBoundaryBadge}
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
                {copy.fieldNameLabel}
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={copy.fieldNamePlaceholder}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-warm-200 bg-white px-3 py-2 text-sm text-forest-900 focus:border-forest-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-forest-800">
                {copy.cropNameLabel}
              </label>
              <input
                type="text"
                required
                value={cropName}
                onChange={(e) => setCropName(e.target.value)}
                placeholder={copy.cropNamePlaceholder}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-warm-200 bg-white px-3 py-2 text-sm text-forest-900 focus:border-forest-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-forest-800">
                {copy.sowingDateLabel}
              </label>
              <input
                type="date"
                required
                value={sowingDate}
                onChange={(e) => setSowingDate(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-warm-200 bg-white px-3 py-2 text-sm text-forest-900 focus:border-forest-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-forest-800">
                {copy.irrigationLabel}
              </label>
              <select
                value={irrigationSource}
                onChange={(e) => setIrrigationSource(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-warm-200 bg-white px-3 py-2 text-sm text-forest-900 focus:border-forest-700 focus:outline-none"
              >
                {IRRIGATION_ENUM_VALUES.map((opt) => (
                  <option key={opt} value={opt}>
                    {getIrrigationLabel(opt, language)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-forest-800">
                {copy.areaUnitLabel}
              </label>
              <select
                value={areaUnit}
                onChange={(e) => setAreaUnit(e.target.value as AreaUnit)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-warm-200 bg-white px-3 py-2 text-sm text-forest-900 focus:border-forest-700 focus:outline-none"
              >
                {AREA_UNIT_ENUM_VALUES.map((unit) => (
                  <option key={unit} value={unit}>
                    {getAreaUnitLabel(unit, language)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <FieldMapEditor
            points={points}
            onChange={setPoints}
            confirmed={confirmed}
            onConfirmChange={setConfirmed}
            areaUnit={areaUnit}
            language={language}
          />

          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingField(null);
              }}
              className="min-h-[44px] rounded-xl border border-warm-200 bg-white px-4 py-2 text-xs font-medium text-forest-800 hover:bg-warm-100"
            >
              {copy.cancelButton}
            </button>
            <button
              type="submit"
              disabled={saving || !confirmed || points.length < 3}
              className="min-h-[44px] rounded-xl bg-forest-900 px-4 py-2 text-xs font-semibold text-warm-50 hover:bg-forest-800 disabled:opacity-50"
            >
              {saving
                ? copy.savingButton
                : editingField
                  ? copy.updateFieldButton
                  : copy.confirmSaveFieldButton}
            </button>
          </div>
        </form>
      )}

      {/* Safer Localized Delete Confirmation */}
      {pendingDeleteField && (
        <div
          role="alertdialog"
          aria-labelledby="delete-field-title"
          className="mt-5 rounded-2xl border border-red-300 bg-red-50 p-4 text-red-950"
        >
          <p id="delete-field-title" className="text-sm font-bold">
            {copy.deleteConfirmTitle(pendingDeleteField.name)}
          </p>
          <p className="mt-1 text-xs text-red-900">{copy.deleteConfirmBody}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={deleting}
              onClick={() => {
                setPendingDeleteField(null);
                setDeleteError(null);
              }}
              className="min-h-[44px] rounded-xl border border-warm-300 bg-white px-4 py-2 text-xs font-semibold text-forest-900 hover:bg-warm-100 disabled:opacity-50"
            >
              {copy.cancelButton}
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={handleConfirmDelete}
              className="min-h-[44px] rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
            >
              {deleting ? copy.deletingButton : copy.confirmDeleteButton}
            </button>
          </div>
        </div>
      )}

      {/* Registered Fields List */}
      <div className="mt-5">
        {loading ? (
          <p className="text-xs text-forest-700">{copy.loadingFields}</p>
        ) : fields.length === 0 ? (
          <div className="rounded-xl border border-dashed border-warm-200 bg-warm-50 p-6 text-center">
            <p className="text-sm font-medium text-forest-900">
              {copy.emptyTitle}
            </p>
            <p className="mt-1 text-xs text-forest-700">{copy.emptyBody}</p>
          </div>
        ) : (
          <>
            {/* Mobile Stacked Cards (<768px) */}
            <div className="space-y-3 md:hidden">
              {fields.map((field) => (
                <article
                  key={field.id}
                  className="rounded-2xl border border-warm-200 bg-warm-50 p-4 text-sm text-forest-900"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-forest-950">
                        {field.name}
                      </h3>
                      <p className="text-xs font-medium text-forest-700">
                        {field.crop_name}
                      </p>
                    </div>
                    <span className="inline-flex rounded-full bg-limeaccent-100 px-2.5 py-0.5 text-xs font-semibold text-forest-900">
                      {copy.confirmedBadge}
                    </span>
                  </div>

                  <dl className="mt-3 grid grid-cols-2 gap-2 border-y border-warm-200/80 py-2.5 text-xs">
                    <div>
                      <dt className="text-forest-700">{copy.colArea}</dt>
                      <dd className="font-semibold text-forest-950">
                        {field.reported_area.toFixed(2)}{" "}
                        {copy.areaUnitShort[field.area_unit]}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-forest-700">{copy.colSowingDate}</dt>
                      <dd className="font-semibold text-forest-950">
                        {field.sowing_date}
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-forest-700">{copy.colIrrigation}</dt>
                      <dd className="font-semibold text-forest-950">
                        {getIrrigationLabel(field.irrigation_source, language)}
                      </dd>
                    </div>
                  </dl>

                  <div className="mt-3 grid grid-cols-2 gap-2">
                    {onSelectFieldForVegetation && (
                      <button
                        type="button"
                        onClick={() => onSelectFieldForVegetation(field.id)}
                        className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-semibold ${
                          selectedFieldId === field.id
                            ? "border-forest-900 bg-forest-900 text-warm-50"
                            : "border-limeaccent-500/60 bg-limeaccent-100 text-forest-950 hover:bg-limeaccent-400"
                        }`}
                      >
                        {selectedFieldId === field.id
                          ? copy.viewingHealthButton
                          : copy.viewHealthButton}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setInspectingField(
                          inspectingField?.id === field.id ? null : field
                        )
                      }
                      className="min-h-[44px] rounded-xl border border-warm-200 bg-white px-3 py-2 text-xs font-semibold text-forest-900 hover:bg-warm-100"
                    >
                      {inspectingField?.id === field.id
                        ? copy.hideMapButton
                        : copy.viewMapButton}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditForm(field)}
                      className="min-h-[44px] rounded-xl border border-warm-200 bg-white px-3 py-2 text-xs font-semibold text-forest-900 hover:bg-warm-100"
                    >
                      {copy.editButton}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteError(null);
                        setPendingDeleteField(field);
                      }}
                      className="min-h-[44px] rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800 hover:bg-red-100"
                    >
                      {copy.deleteButton}
                    </button>
                  </div>
                </article>
              ))}
            </div>

            {/* Desktop Table (>=768px) */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-warm-200 text-xs uppercase tracking-wider text-forest-700">
                    <th className="py-2.5 pr-4">{copy.colFieldName}</th>
                    <th className="py-2.5 pr-4">{copy.colCrop}</th>
                    <th className="py-2.5 pr-4">{copy.colSowingDate}</th>
                    <th className="py-2.5 pr-4">{copy.colIrrigation}</th>
                    <th className="py-2.5 pr-4">{copy.colArea}</th>
                    <th className="py-2.5 pr-4">{copy.colBoundary}</th>
                    <th className="py-2.5 text-right">{copy.colActions}</th>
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
                        {getIrrigationLabel(field.irrigation_source, language)}
                      </td>
                      <td className="py-3 pr-4 text-forest-900">
                        <span className="font-medium">
                          {field.reported_area.toFixed(2)}{" "}
                          {copy.areaUnitShort[field.area_unit]}
                        </span>
                        <span className="block text-[11px] text-forest-700">
                          ({field.calculated_area_hectares.toFixed(2)}{" "}
                          {copy.areaUnitShort.hectares} /{" "}
                          {field.calculated_area_acres.toFixed(2)}{" "}
                          {copy.areaUnitShort.acres})
                        </span>
                      </td>
                      <td className="py-3 pr-4">
                        <span className="inline-flex rounded-full bg-limeaccent-100 px-2.5 py-0.5 text-xs font-semibold text-forest-900">
                          {copy.confirmedBadge}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          {onSelectFieldForVegetation && (
                            <button
                              type="button"
                              onClick={() => onSelectFieldForVegetation(field.id)}
                              className={`min-h-[44px] rounded-lg border px-3 py-2 text-xs font-medium ${
                                selectedFieldId === field.id
                                  ? "border-forest-900 bg-forest-900 text-warm-50"
                                  : "border-limeaccent-500/60 bg-limeaccent-100 text-forest-950 hover:bg-limeaccent-400"
                              }`}
                            >
                              {selectedFieldId === field.id
                                ? copy.viewingHealthButton
                                : copy.viewHealthButton}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setInspectingField(
                                inspectingField?.id === field.id ? null : field
                              )
                            }
                            className="min-h-[44px] rounded-lg border border-warm-200 bg-warm-50 px-3 py-2 text-xs font-medium text-forest-900 hover:bg-warm-100"
                          >
                            {inspectingField?.id === field.id
                              ? copy.hideMapButton
                              : copy.viewMapButton}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditForm(field)}
                            className="min-h-[44px] rounded-lg border border-warm-200 bg-warm-50 px-3 py-2 text-xs font-medium text-forest-900 hover:bg-warm-100"
                          >
                            {copy.editButton}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteError(null);
                              setPendingDeleteField(field);
                            }}
                            className="min-h-[44px] rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800 hover:bg-red-100"
                          >
                            {copy.deleteButton}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Read-only Map Preview for Selected Field */}
      {inspectingField && !showForm && (
        <div className="agri-sage-inset mt-5 rounded-2xl p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-forest-900">
              {copy.boundaryPreviewTitle(inspectingField.name)}
            </h3>
            <button
              type="button"
              onClick={() => setInspectingField(null)}
              className="min-h-[44px] rounded-lg px-3 py-2 text-xs font-medium text-forest-700 hover:bg-warm-100 hover:text-forest-900"
            >
              {copy.closePreviewButton}
            </button>
          </div>
          <FieldMapEditor
            points={geoJSONPolygonToPoints(inspectingField.boundary_geojson)}
            onChange={() => {}}
            confirmed={inspectingField.boundary_confirmed}
            onConfirmChange={() => {}}
            areaUnit={inspectingField.area_unit}
            readOnly
            language={language}
          />
        </div>
      )}
    </section>
  );
}
