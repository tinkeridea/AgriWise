"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import type {
  FieldObservation,
  FieldObservationsResponse,
  FieldRecord,
} from "@/lib/api";
import { geoJSONPolygonToPoints } from "@/lib/geo";
import { selectPrimaryObservation } from "@/lib/observationSelection";

interface FieldSatelliteMapSectionProps {
  selectedField: FieldRecord | null;
  observations: FieldObservationsResponse | null;
  observationsLoading: boolean;
  observationsError: string | null;
}

export default function FieldSatelliteMapSection({
  selectedField,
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

  return (
    <section
      id="field-satellite-map"
      className="agri-surface-ivory rounded-3xl p-5 sm:p-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-warm-100 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold text-forest-950">
              आपका खेत — सैटेलाइट जानकारी
            </h2>
            {activeObservation && (
              <span
                className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  activeObservation.is_demo
                    ? "bg-limeaccent-400 text-forest-950"
                    : "bg-forest-900 text-warm-50"
                }`}
              >
                {activeObservation.is_demo
                  ? "DEMO DATA"
                  : "REAL SATELLITE DATA"}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-forest-700">
            {selectedField
              ? `${selectedField.name} (${selectedField.crop_name}) · PostGIS से प्राप्त असली खेत की सीमा`
              : "नक्शा देखने के लिए कृपया कोई खेत चुनें।"}
          </p>
        </div>

        {allObservations.length > 0 && (
          <div className="flex items-center gap-2">
            <label
              htmlFor="map-observation-date"
              className="text-xs font-semibold text-forest-900"
            >
              तारीख चुनें:
            </label>
            <select
              id="map-observation-date"
              aria-label="तारीख चुनें"
              value={activeObservation?.id ?? ""}
              onChange={(e) => setSelectedObservationId(e.target.value)}
              className="rounded-lg border border-warm-200 bg-warm-50 px-3 py-1.5 text-xs font-medium text-forest-900"
            >
              {allObservations.map((obs) => (
                <option key={obs.id} value={obs.id}>
                  {obs.observation_date} ·{" "}
                  {obs.is_demo ? "DEMO" : "REAL"} (NDVI:{" "}
                  {obs.ndvi_avg !== null ? obs.ndvi_avg.toFixed(4) : "N/A"})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {!selectedField ? (
        <div className="mt-5 rounded-2xl border border-dashed border-warm-200 bg-warm-50 p-6 text-center text-sm text-forest-800">
          खेत का नक्शा देखने के लिए कृपया अपना खेत चुनें।
        </div>
      ) : (
        <div className="mt-5 grid gap-5 lg:grid-cols-3">
          {/* Map Container */}
          <div className="lg:col-span-2">
            {hasValidGeometry ? (
              <div
                ref={containerRef}
                aria-label="Field boundary map"
                className="h-72 w-full overflow-hidden rounded-2xl border border-warm-200 sm:h-80"
              />
            ) : (
              <div className="flex h-72 items-center justify-center rounded-2xl border border-dashed border-warm-300 bg-warm-50 p-6 text-center text-xs text-forest-800 sm:h-80">
                इस खेत की मान्य सीमा (GeoJSON Polygon) उपलब्ध नहीं है।
              </div>
            )}
            <p className="mt-2 text-[11px] text-forest-700">
              नोट: नक्शे पर दिखाया गया रंग केवल खेत की असली सीमा दिखाता है, खेत के
              अंदर हरियाली के बंटवारे का नक्शा नहीं है।
            </p>
          </div>

          {/* Selected Observation Card */}
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-warm-200 bg-warm-50 p-4 sm:p-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-forest-800">
                हरियाली का संकेत (सैटेलाइट डेटा)
              </p>

              {observationsLoading && !activeObservation ? (
                <p className="mt-3 text-xs text-forest-700">
                  सैटेलाइट जानकारी लोड हो रही है...
                </p>
              ) : observationsError ? (
                <p className="mt-3 text-xs text-red-700">
                  {observationsError}
                </p>
              ) : activeObservation ? (
                <div className="mt-3 space-y-2.5 text-xs text-forest-900">
                  <div className="flex items-center justify-between border-b border-warm-200 pb-2">
                    <span className="text-forest-700">तारीख:</span>
                    <span className="font-semibold">
                      {activeObservation.observation_date}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-b border-warm-200 pb-2">
                    <span className="text-forest-700">हरियाली (NDVI):</span>
                    <span className="text-base font-bold text-forest-950">
                      {activeObservation.ndvi_avg !== null
                        ? activeObservation.ndvi_avg.toFixed(4)
                        : "उपलब्ध नहीं"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-b border-warm-200 pb-2">
                    <span className="text-forest-700">डेटा प्रकार:</span>
                    <span className="font-semibold">
                      {activeObservation.is_demo
                        ? "DEMO DATA"
                        : "REAL SATELLITE DATA"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-b border-warm-200 pb-2">
                    <span className="text-forest-700">बादल (Cloud):</span>
                    <span className="font-semibold">
                      {activeObservation.cloud_cover_pct !== null
                        ? `${activeObservation.cloud_cover_pct.toFixed(2)}%`
                        : "उपलब्ध नहीं"}
                    </span>
                  </div>
                  <div>
                    <span className="text-forest-700">स्रोत: </span>
                    <span className="font-medium">
                      {activeObservation.source}
                    </span>
                  </div>
                </div>
              ) : (
                <p className="mt-3 text-xs text-forest-700">
                  इस खेत के लिए अभी कोई सैटेलाइट जानकारी उपलब्ध नहीं है।
                </p>
              )}
            </div>

            <div className="rounded-xl border border-warm-200 bg-warm-100 p-3 text-[11px] leading-relaxed text-forest-900">
              NDVI केवल पत्तियों की हरियाली का संकेत देता है। यह फसल की सेहत,
              बीमारी, पानी की कमी या पैदावार की पक्की जांच नहीं है।
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
