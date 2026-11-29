import type { FieldObservation } from "@/lib/api";

export interface SelectedObservationPair {
  latest: FieldObservation | null;
  previous: FieldObservation | null;
  hasRealObservations: boolean;
}

/**
 * Select the newest real satellite observation (with non-null NDVI) when available,
 * falling back to demo observations only when no real observation exists.
 * Always pairs `previous` from the same data mode (`is_demo`) as `latest`.
 */
export function selectPrimaryObservation(
  observations: FieldObservation[]
): SelectedObservationPair {
  const realObs = observations
    .filter((obs) => !obs.is_demo && obs.ndvi_avg !== null)
    .sort((a, b) => b.observation_date.localeCompare(a.observation_date));

  if (realObs.length > 0) {
    return {
      latest: realObs[0],
      previous: realObs[1] ?? null,
      hasRealObservations: true,
    };
  }

  const demoObs = observations
    .filter((obs) => obs.is_demo && obs.ndvi_avg !== null)
    .sort((a, b) => b.observation_date.localeCompare(a.observation_date));

  return {
    latest: demoObs[0] ?? null,
    previous: demoObs[1] ?? null,
    hasRealObservations: false,
  };
}
