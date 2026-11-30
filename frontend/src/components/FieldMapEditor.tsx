"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import type { PreferredLanguage } from "@/lib/api";
import {
  calculateAreaHectares,
  hectaresToAcres,
  type LatLngPoint,
} from "@/lib/geo";
import { getMyFieldsCopy } from "@/lib/stage4Localization";

interface FieldMapEditorProps {
  points: LatLngPoint[];
  onChange: (points: LatLngPoint[]) => void;
  confirmed: boolean;
  onConfirmChange: (confirmed: boolean) => void;
  areaUnit: "acres" | "hectares";
  readOnly?: boolean;
  language?: PreferredLanguage;
}

const DEFAULT_CENTER: [number, number] = [29.6857, 76.9905];
const DEFAULT_ZOOM = 15;

export default function FieldMapEditor({
  points,
  onChange,
  confirmed,
  onConfirmChange,
  areaUnit,
  readOnly = false,
  language,
}: FieldMapEditorProps) {
  const copy = getMyFieldsCopy(language);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const pointsRef = useRef<LatLngPoint[]>(points);
  const onChangeRef = useRef(onChange);
  const onConfirmRef = useRef(onConfirmChange);
  const readOnlyRef = useRef(readOnly);

  pointsRef.current = points;
  onChangeRef.current = onChange;
  onConfirmRef.current = onConfirmChange;
  readOnlyRef.current = readOnly;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter: [number, number] =
      pointsRef.current.length > 0
        ? [pointsRef.current[0].lat, pointsRef.current[0].lng]
        : DEFAULT_CENTER;

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: DEFAULT_ZOOM,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);

    map.on("click", (e: L.LeafletMouseEvent) => {
      if (readOnlyRef.current) return;
      const next = [
        ...pointsRef.current,
        { lat: e.latlng.lat, lng: e.latlng.lng },
      ];
      onChangeRef.current(next);
      onConfirmRef.current(false);
    });

    mapRef.current = map;
    layerGroupRef.current = layerGroup;

    const resizeTimer = setTimeout(() => {
      if (mapRef.current === map) {
        map.invalidateSize();
      }
    }, 100);

    return () => {
      clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layerGroup = layerGroupRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();

    if (points.length >= 2) {
      const latLngs = points.map((p) => [p.lat, p.lng] as [number, number]);
      if (points.length >= 3) {
        L.polygon(latLngs, {
          color: "#163322",
          weight: 2.5,
          fillColor: "#84CC16",
          fillOpacity: 0.32,
          className: readOnly ? "agri-animated-polygon" : undefined,
        }).addTo(layerGroup);
      } else {
        L.polyline(latLngs, {
          color: "#163322",
          weight: 2.5,
          dashArray: "5,5",
        }).addTo(layerGroup);
      }
    }

    points.forEach((pt, idx) => {
      const marker = L.marker([pt.lat, pt.lng], {
        draggable: !readOnly,
        icon: L.divIcon({
          className: "agriwise-vertex-marker",
          html: `<div style="width:14px;height:14px;border-radius:9999px;background:#84CC16;border:2px solid #163322;box-shadow:0 1px 3px rgba(0,0,0,0.4);"></div>`,
          iconSize: [14, 14],
          iconAnchor: [7, 7],
        }),
      });

      if (!readOnly) {
        marker.on("dragend", () => {
          const updatedPos = marker.getLatLng();
          const next = pointsRef.current.map((existing, i) =>
            i === idx ? { lat: updatedPos.lat, lng: updatedPos.lng } : existing
          );
          onChangeRef.current(next);
          onConfirmRef.current(false);
        });
      }

      marker.addTo(layerGroup);
    });

    if (points.length >= 3 && readOnly) {
      const bounds = L.latLngBounds(
        points.map((p) => [p.lat, p.lng] as [number, number])
      );
      map.fitBounds(bounds, { padding: [24, 24] });
    }
  }, [points, readOnly]);

  const areaHa = calculateAreaHectares(points);
  const areaAcres = hectaresToAcres(areaHa);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium text-forest-800">
          {readOnly ? copy.mapPreviewLabel : copy.mapDrawInstruction}
        </p>
        {!readOnly && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onChange(points.slice(0, -1));
                onConfirmChange(false);
              }}
              disabled={points.length === 0}
              className="min-h-[44px] rounded-lg border border-warm-200 bg-warm-50 px-3.5 py-2 text-xs font-medium text-forest-900 hover:bg-warm-100 disabled:opacity-50"
            >
              {copy.undoPointButton}
            </button>
            <button
              type="button"
              onClick={() => {
                onChange([]);
                onConfirmChange(false);
              }}
              disabled={points.length === 0}
              className="min-h-[44px] rounded-lg border border-warm-200 bg-warm-50 px-3.5 py-2 text-xs font-medium text-forest-900 hover:bg-warm-100 disabled:opacity-50"
            >
              {copy.clearBoundaryButton}
            </button>
          </div>
        )}
      </div>

      <div className="relative overflow-hidden rounded-xl border border-warm-200 bg-warm-100 shadow-inner">
        <div ref={containerRef} className="h-64 w-full sm:h-72" />
        {readOnly && points.length >= 3 && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-[400] overflow-hidden"
          >
            <div className="agri-map-scan-beam h-16 w-full" />
            <div className="absolute right-2.5 top-2.5 rounded-full border border-forest-800/20 bg-forest-950/80 px-2.5 py-1 text-[10px] font-semibold tracking-wide text-limeaccent-400 backdrop-blur-sm">
              {copy.boundaryActiveBadge}
            </div>
          </div>
        )}
      </div>

      <div className="grid gap-3 rounded-lg border border-warm-200 bg-warm-50 p-3 text-xs sm:grid-cols-3">
        <div>
          <span className="font-medium text-forest-700">
            {copy.cornersLabel}{" "}
          </span>
          <span className="font-semibold text-forest-900">{points.length}</span>
          {points.length < 3 && (
            <span className="ml-1 text-forest-700">{copy.minCornersHint}</span>
          )}
        </div>
        <div>
          <span className="font-medium text-forest-700">
            {copy.approxAreaLabel}{" "}
          </span>
          <span className="font-semibold text-forest-900">
            {areaUnit === "acres"
              ? `${areaAcres.toFixed(2)} ${copy.areaUnitShort.acres}`
              : `${areaHa.toFixed(2)} ${copy.areaUnitShort.hectares}`}
          </span>
        </div>
        <div className="text-forest-700">
          ({areaHa.toFixed(2)} {copy.areaUnitShort.hectares} /{" "}
          {areaAcres.toFixed(2)} {copy.areaUnitShort.acres})
        </div>
      </div>

      <div className="rounded-lg border border-warm-200 bg-warm-100 px-3 py-2 text-xs text-forest-800">
        <strong>{copy.boundaryDisclaimerLabel}</strong>{" "}
        {copy.boundaryDisclaimerBody}
      </div>

      {!readOnly && (
        <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 rounded-lg border border-limeaccent-500/40 bg-limeaccent-100/60 p-3 text-xs text-forest-950">
          <input
            type="checkbox"
            checked={confirmed}
            disabled={points.length < 3}
            onChange={(e) => onConfirmChange(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-forest-700 text-forest-900 focus:ring-forest-800"
          />
          <span>
            <strong>{copy.confirmRequiredLabel}</strong>{" "}
            {copy.confirmRequiredBody}
          </span>
        </label>
      )}
    </div>
  );
}
