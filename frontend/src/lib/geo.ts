export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface GeoJSONPolygon {
  type: "Polygon";
  coordinates: number[][][];
}

const EARTH_RADIUS_M = 6378137;
const ACRES_PER_HECTARE = 2.471053814671653;

/**
 * Calculate approximate geodesic area of a polygon in square meters
 * using the spherical excess formula on WGS84 sphere radius.
 */
export function calculatePolygonAreaSqMeters(points: LatLngPoint[]): number {
  if (points.length < 3) return 0;

  const toRad = (deg: number) => (deg * Math.PI) / 180;
  let total = 0;

  for (let i = 0; i < points.length; i += 1) {
    const p1 = points[i];
    const p2 = points[(i + 1) % points.length];
    total +=
      toRad(p2.lng - p1.lng) *
      (2 + Math.sin(toRad(p1.lat)) + Math.sin(toRad(p2.lat)));
  }

  return Math.abs((total * EARTH_RADIUS_M * EARTH_RADIUS_M) / 2);
}

export function calculateAreaHectares(points: LatLngPoint[]): number {
  return calculatePolygonAreaSqMeters(points) / 10000;
}

export function hectaresToAcres(hectares: number): number {
  return hectares * ACRES_PER_HECTARE;
}

export function pointsToGeoJSONPolygon(points: LatLngPoint[]): GeoJSONPolygon {
  const ring = points.map((pt) => [
    Number(pt.lng.toFixed(6)),
    Number(pt.lat.toFixed(6)),
  ]);
  if (ring.length > 0) {
    ring.push([ring[0][0], ring[0][1]]);
  }
  return {
    type: "Polygon",
    coordinates: [ring],
  };
}

export function geoJSONPolygonToPoints(geojson: GeoJSONPolygon): LatLngPoint[] {
  const ring = geojson.coordinates?.[0] ?? [];
  if (ring.length < 2) return [];
  // Exclude closing duplicate vertex
  return ring.slice(0, -1).map(([lng, lat]) => ({ lat, lng }));
}
