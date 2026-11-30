"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import type {
  FieldObservation,
  FieldObservationsResponse,
  FieldRecord,
  PreferredLanguage,
} from "@/lib/api";
import {
  getFieldHealthCopy,
  getLocalizedGreennessLabel,
} from "@/lib/fieldHealthLocalization";
import { geoJSONPolygonToPoints } from "@/lib/geo";
import { selectPrimaryObservation } from "@/lib/observationSelection";

interface FieldSatelliteMapSectionProps {
  selectedField: FieldRecord | null;
  language?: PreferredLanguage;
  observations: FieldObservationsResponse | null;
  observationsLoading: boolean;
  observationsError: string | null;
}

export default function FieldSatelliteMapSection({
  selectedField,
  language,
  observations,
  observationsLoading,
  observationsError,
}: FieldSatelliteMapSectionProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const allObservations: FieldObservation[] = useMemo(
    () => observations?.observations ?? [],
    [observations]
  );

  const primarySelection = useMemo(
    () => selectPrimaryObservation(allObservations),
    [allObservations]
  );

  const [selectedObservationId, setSelectedObservationId] = useState<
    string | null
  >(null);

  useEffect(() => {
    setSelectedObservationId(primarySelection.latest?.id ?? null);
  }, [selectedField?.id, primarySelection.latest?.id]);

  const activeObservation: FieldObservation | null = useMemo(() => {
    if (allObservations.length === 0) return null;
    return (
      allObservations.find((obs) => obs.id === selectedObservationId) ??
      primarySelection.latest ??
      allObservations[0] ??
      null
    );
  }, [allObservations, selectedObservationId, primarySelection.latest]);

  const polygonPoints = useMemo(() => {
    if (!selectedField?.boundary_geojson) return [];
    return geoJSONPolygonToPoints(selectedField.boundary_geojson);
  }, [selectedField]);

  const hasValidGeometry = polygonPoints.length >= 3;

  // Initialize Leaflet map once when container is mounted and geometry is valid
  useEffect(() => {
    if (!containerRef.current || !hasValidGeometry) {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        layerGroupRef.current = null;
      }
      return;
    }

    if (!mapRef.current) {
      const map = L.map(containerRef.current, {
        center: [polygonPoints[0].lat, polygonPoints[0].lng],
        zoom: 15,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 19,
      }).addTo(map);

      layerGroupRef.current = L.layerGroup().addTo(map);
      mapRef.current = map;

      setTimeout(() => {
        map.invalidateSize();
      }, 100);
    }

    const map = mapRef.current;
    const layerGroup = layerGroupRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();
    const latLngs: [number, number][] = polygonPoints.map((p) => [
      p.lat,
      p.lng,
    ]);
    const polygon = L.polygon(latLngs, {
      color: "#1b4332",
      weight: 3,
      fillColor: "#52b788",
      fillOpacity: 0.22,
    }).addTo(layerGroup);

    if (selectedField) {
      polygon.bindPopup(
        `<strong>${selectedField.name}</strong><br/>${selectedField.crop_name}`
      );
    }

    map.fitBounds(polygon.getBounds(), { padding: [24, 24] });
    map.invalidateSize();
  }, [hasValidGeometry, polygonPoints, selectedField]);

  // Clean up Leaflet instance on unmount
  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        layerGroupRef.current = null;
      }
    };
  }, []);

  const copy = getFieldHealthCopy(language);
  const selectedFieldLabel = selectedField
    ? `${selectedField.name} (${selectedField.crop_name})`
    : null;

  return (
    <section
      id="field-satellite-map"
      className="agri-surface-ivory overflow-x-hidden rounded-3xl p-4 sm:p-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-warm-100 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold text-forest-950">
              {copy.mapTitle}
            </h2>
            {activeObservation && (
              <span
                className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  activeObservation.is_demo
                    ? "bg-limeaccent-400 text-forest-950"
                    : "bg-forest-900 text-warm-50"
                }`}
              >
                {activeObservation.is_demo ? copy.demoBadge : copy.realBadge}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-forest-700">
            {copy.mapSubtitle(selectedFieldLabel)}
          </p>
        </div>

        {allObservations.length > 0 && (
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <label
              htmlFor="map-observation-date"
              className="text-xs font-semibold text-forest-900"
            >
              {copy.selectDateLabel}
            </label>
            <select
              id="map-observation-date"
              aria-label={copy.selectDateLabel}
              value={activeObservation?.id ?? ""}
              onChange={(e) => setSelectedObservationId(e.target.value)}
              className="min-h-[44px] max-w-full flex-1 rounded-xl border border-warm-200 bg-warm-50 px-3 py-2 text-xs font-medium text-forest-900 sm:flex-initial"
            >
              {allObservations.map((obs) => (
                <option key={obs.id} value={obs.id}>
                  {obs.observation_date} ·{" "}
                  {obs.is_demo ? copy.demoBadge : copy.realBadge} (
                  {getLocalizedGreennessLabel(obs.ndvi_avg, language)})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {!selectedField ? (
        <div className="mt-5 rounded-2xl border border-dashed border-warm-200 bg-warm-50 p-6 text-center text-sm text-forest-800">
          {copy.selectFieldForMap}
        </div>
      ) : (
        <div className="mt-5 grid gap-5 lg:grid-cols-3">
          {/* Map Container */}
          <div className="min-w-0 lg:col-span-2">
            {hasValidGeometry ? (
              <div
                ref={containerRef}
                aria-label={copy.mapTitle}
                className="h-64 w-full overflow-hidden rounded-2xl border border-warm-200 sm:h-80"
              />
            ) : (
              <div className="flex h-64 items-center justify-center rounded-2xl border border-dashed border-warm-300 bg-warm-50 p-6 text-center text-xs text-forest-800 sm:h-80">
                {copy.missingBoundaryText}
              </div>
            )}
            <p className="mt-2 text-xs leading-relaxed text-forest-700">
              {copy.boundaryLimitationNote}
            </p>
          </div>

          {/* Selected Observation Card */}
          <div className="flex min-w-0 flex-col justify-between gap-4 rounded-2xl border border-warm-200 bg-warm-50 p-4 sm:p-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-forest-800">
                {copy.observationDetailsHeading}
              </p>

              {observationsLoading && !activeObservation ? (
                <p className="mt-3 text-xs text-forest-700">
                  {copy.loadingObservations}
                </p>
              ) : observationsError ? (
                <p className="mt-3 text-xs text-red-700">
                  {observationsError}
                </p>
              ) : activeObservation ? (
                <div className="mt-3 space-y-2.5 text-xs text-forest-900">
                  <div className="flex items-center justify-between gap-2 border-b border-warm-200 pb-2">
                    <span className="text-forest-700">{copy.dateLabel}</span>
                    <span className="font-semibold">
                      {activeObservation.observation_date}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-b border-warm-200 pb-2">
                    <span className="text-forest-700">
                      {copy.greennessLabel}
                    </span>
                    <span className="text-right font-bold text-forest-950">
                      {getLocalizedGreennessLabel(
                        activeObservation.ndvi_avg,
                        language
                      )}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-b border-warm-200 pb-2">
                    <span className="text-forest-700">
                      {copy.dataTypeLabel}
                    </span>
                    <span className="font-semibold">
                      {activeObservation.is_demo
                        ? copy.demoBadge
                        : copy.realBadge}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-b border-warm-200 pb-2">
                    <span className="text-forest-700">{copy.cloudLabel}</span>
                    <span className="font-semibold">
                      {activeObservation.cloud_cover_pct !== null
                        ? `${activeObservation.cloud_cover_pct.toFixed(1)}%`
                        : copy.unavailableLabel}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-forest-700">{copy.sourceLabel}</span>
                    <span className="font-medium">
                      {activeObservation.source}
                    </span>
                  </div>
                </div>
              ) : (
                <p className="mt-3 text-xs text-forest-700">
                  {copy.noObservationsText}
                </p>
              )}
            </div>

            <div className="rounded-xl border border-warm-200 bg-warm-100 p-3 text-xs leading-relaxed text-forest-900">
              {copy.ndviLimitationNote}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
