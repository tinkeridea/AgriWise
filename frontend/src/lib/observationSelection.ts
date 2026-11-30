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

export interface HistoryObservationSelection {
  observations: FieldObservation[];
  chartObservations: FieldObservation[];
  isDemo: boolean;
}

/**
 * Select observations for the Field History timeline and NDVI chart.
 * When valid real observations exist (`!is_demo && ndvi_avg !== null`), use only
 * those so real and demo data are never mixed in the timeline, chart, or header badge.
 * Falls back to demo observations only when no valid real observation exists.
 */
export function selectHistoryObservations(
  observations: FieldObservation[]
): HistoryObservationSelection {
  const validReal = observations
    .filter((obs) => !obs.is_demo && obs.ndvi_avg !== null)
    .sort((a, b) => b.observation_date.localeCompare(a.observation_date));

  if (validReal.length > 0) {
    return {
      observations: validReal,
      chartObservations: validReal,
      isDemo: false,
    };
  }

  const validDemo = observations
    .filter((obs) => obs.is_demo && obs.ndvi_avg !== null)
    .sort((a, b) => b.observation_date.localeCompare(a.observation_date));

  return {
    observations: validDemo,
    chartObservations: validDemo,
    isDemo: true,
  };
}
