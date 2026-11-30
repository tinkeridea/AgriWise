import type { GeoJSONPolygon } from "@/lib/geo";

export type PreferredLanguage = "Hindi" | "Hinglish" | "English";
export type AreaUnit = "acres" | "hectares";

export interface FarmerProfile {
  id: string;
  name: string;
  preferred_language: PreferredLanguage;
  location: string | null;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface FieldRecord {
  id: string;
  farmer_id: string;
  name: string;
  crop_name: string;
  sowing_date: string;
  irrigation_source: string;
  area_unit: AreaUnit;
  reported_area: number;
  calculated_area_hectares: number;
  calculated_area_acres: number;
  boundary_geojson: GeoJSONPolygon;
  boundary_confirmed: boolean;
  created_at: string;
  updated_at: string;
}

export interface EarthEngineStatus {
  provider: string;
  enabled: boolean;
  configured: boolean;
  sdk_installed: boolean;
  status: string;
  reason: string;
}

export interface FieldObservation {
  id: string;
  field_id: string;
  observation_date: string;
  source: string;
  ndvi_avg: number | null;
  ndvi_min: number | null;
  ndvi_max: number | null;
  cloud_cover_pct: number | null;
  data_quality: string | null;
  condition_summary: string;
  is_demo: boolean;
  computation_method: "demo_seed" | "calculated";
  notes: string | null;
  created_at: string;
}

export interface FieldObservationsResponse {
  field_id: string;
  field_name: string;
  data_mode: "real" | "demo" | "mixed" | "unavailable";
  is_demo: boolean;
  provider_status: EarthEngineStatus;
  latest_observation: FieldObservation | null;
  observations: FieldObservation[];
  safety_disclaimer: string;
}

export interface ObservationFetchResponse {
  field_id: string;
  status: "fetched" | "no_imagery";
  scenes_found: number;
  saved_count: number;
  acquisition_dates: string[];
  observations: FieldObservation[];
}

export interface FieldIntelligenceReport {
  field_id: string;
  field_name: string;
  data_mode: "real" | "demo" | "unavailable";
  is_demo: boolean;
  sufficient_data: boolean;
  valid_real_observations_count: number;
  valid_demo_observations_count: number;
  total_observations_count: number;
  latest_ndvi: number | null;
  previous_ndvi: number | null;
  ndvi_change_abs: number | null;
  ndvi_change_pct: number | null;
  latest_observation_date: string | null;
  previous_observation_date: string | null;
  source: string | null;
  computation_method: "demo_seed" | "calculated" | null;
  cloud_cover_pct: number | null;
  interpretation: string;
  safety_disclaimer: string;
  observations_used: FieldObservation[];
}

export interface LLMProviderStatus {
  provider: string;
  model: string;
  available: boolean;
  configured: boolean;
  status: string;
  reason: string;
}

export interface SpeechProviderStatus {
  stt_provider: string;
  stt_enabled: boolean;
  stt_status: string;
  stt_fallback: string;
  tts_provider: string;
  tts_enabled: boolean;
  tts_status: string;
  tts_fallback: string;
  credentials_configured: boolean;
  reason: string;
  gemini_transcribe_enabled?: boolean;
  gemini_transcribe_model?: string;
}

export interface VoiceTranscribeResponse {
  transcript: string;
  detected_language: string | null;
  provider: string;
  model: string;
}

export interface AssistantStatusResponse {
  active_llm: LLMProviderStatus;
  ollama: LLMProviderStatus;
  gemini: LLMProviderStatus;
  speech: SpeechProviderStatus;
}

export interface GroundedContextSummary {
  farmer_id: string;
  farmer_name: string;
  field_id: string | null;
  field_name: string | null;
  crop_name: string | null;
  sowing_date: string | null;
  irrigation_source: string | null;
  reported_area: number | null;
  area_unit: string | null;
  data_mode: string;
  is_demo_data: boolean;
  observations_available: boolean;
  latest_observation: {
    observation_date: string;
    source: string;
    ndvi_avg: number | null;
    cloud_cover_pct: number | null;
    data_quality: string | null;
    condition_summary: string;
    is_demo: boolean;
  } | null;
  previous_observation: {
    observation_date: string;
    ndvi_avg: number | null;
  } | null;
  ndvi_change_delta: number | null;
  safety_disclaimer: string;
}

export interface AssistantQueryResponse {
  answer: string;
  language: PreferredLanguage;
  provider: string;
  model: string;
  saved_to_history: boolean;
  grounded_context: GroundedContextSummary;
  safety_disclaimer: string;
}

export class AssistantUnavailableError extends Error {
  providerStatus?: LLMProviderStatus;
  groundedContext?: GroundedContextSummary;

  constructor(
    message: string,
    providerStatus?: LLMProviderStatus,
    groundedContext?: GroundedContextSummary
  ) {
    super(message);
    this.name = "AssistantUnavailableError";
    this.providerStatus = providerStatus;
    this.groundedContext = groundedContext;
  }
}

export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

async function parseResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const errBody = await res.json();
      if (typeof errBody?.detail === "string") {
        detail = errBody.detail;
      } else if (Array.isArray(errBody?.detail)) {
        detail = errBody.detail
          .map((item: { msg?: string }) => item.msg ?? "Validation error")
          .join("; ");
      }
    } catch {
      // Ignore non-JSON error body
    }
    throw new Error(detail);
  }
  if (res.status === 204) {
    return undefined as T;
  }
  return res.json() as Promise<T>;
}

export async function listFarmers(): Promise<FarmerProfile[]> {
  const res = await fetch(`${API_URL}/api/farmers`, { cache: "no-store" });
  return parseResponse<FarmerProfile[]>(res);
}

export async function getDemoFarmer(): Promise<FarmerProfile> {
  const res = await fetch(`${API_URL}/api/farmers/demo`, { cache: "no-store" });
  return parseResponse<FarmerProfile>(res);
}

export async function createFarmer(payload: {
  name: string;
  preferred_language: PreferredLanguage;
  location: string | null;
}): Promise<FarmerProfile> {
  const res = await fetch(`${API_URL}/api/farmers`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseResponse<FarmerProfile>(res);
}

export async function updateFarmer(
  farmerId: string,
  payload: {
    name?: string;
    preferred_language?: PreferredLanguage;
    location?: string | null;
  }
): Promise<FarmerProfile> {
  const res = await fetch(`${API_URL}/api/farmers/${farmerId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseResponse<FarmerProfile>(res);
}

export async function listFields(farmerId: string): Promise<FieldRecord[]> {
  const res = await fetch(
    `${API_URL}/api/fields?farmer_id=${encodeURIComponent(farmerId)}`,
    { cache: "no-store" }
  );
  return parseResponse<FieldRecord[]>(res);
}

export async function createField(payload: {
  farmer_id: string;
  name: string;
  crop_name: string;
  sowing_date: string;
  irrigation_source: string;
  area_unit: AreaUnit;
  boundary_geojson: GeoJSONPolygon;
  boundary_confirmed: boolean;
}): Promise<FieldRecord> {
  const res = await fetch(`${API_URL}/api/fields`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseResponse<FieldRecord>(res);
}

export async function updateField(
  fieldId: string,
  payload: {
    farmer_id: string;
    name?: string;
    crop_name?: string;
    sowing_date?: string;
    irrigation_source?: string;
    area_unit?: AreaUnit;
    boundary_geojson?: GeoJSONPolygon;
    boundary_confirmed?: boolean;
  }
): Promise<FieldRecord> {
  const res = await fetch(`${API_URL}/api/fields/${fieldId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseResponse<FieldRecord>(res);
}

export async function deleteField(
  fieldId: string,
  farmerId: string
): Promise<void> {
  const res = await fetch(
    `${API_URL}/api/fields/${fieldId}?farmer_id=${encodeURIComponent(farmerId)}`,
    { method: "DELETE" }
  );
  return parseResponse<void>(res);
}

export async function getSatelliteStatus(): Promise<EarthEngineStatus> {
  const res = await fetch(`${API_URL}/api/satellite/status`, {
    cache: "no-store",
  });
  return parseResponse<EarthEngineStatus>(res);
}

export async function getFieldObservations(
  fieldId: string,
  farmerId: string
): Promise<FieldObservationsResponse> {
  const res = await fetch(
    `${API_URL}/api/fields/${fieldId}/observations?farmer_id=${encodeURIComponent(farmerId)}`,
    { cache: "no-store" }
  );
  return parseResponse<FieldObservationsResponse>(res);
}

export async function getFieldIntelligenceReport(
  fieldId: string,
  farmerId: string
): Promise<FieldIntelligenceReport> {
  const res = await fetch(
    `${API_URL}/api/fields/${fieldId}/report?farmer_id=${encodeURIComponent(farmerId)}`,
    { cache: "no-store" }
  );
  return parseResponse<FieldIntelligenceReport>(res);
}

export async function fetchFieldSatelliteObservations(
  fieldId: string,
  farmerId: string,
  options?: {
    startDate?: string;
    endDate?: string;
    maxCloudPct?: number;
  }
): Promise<ObservationFetchResponse> {
  const res = await fetch(`${API_URL}/api/fields/${fieldId}/observations/fetch`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      farmer_id: farmerId,
      ...(options?.startDate ? { start_date: options.startDate } : {}),
      ...(options?.endDate ? { end_date: options.endDate } : {}),
      max_cloud_pct: options?.maxCloudPct ?? 20,
    }),
  });
  return parseResponse<ObservationFetchResponse>(res);
}

export async function getAssistantStatus(): Promise<AssistantStatusResponse> {
  const res = await fetch(`${API_URL}/api/assistant/status`, {
    cache: "no-store",
  });
  return parseResponse<AssistantStatusResponse>(res);
}

export async function transcribeVoiceAudio(
  audioBlob: Blob,
  language: PreferredLanguage
): Promise<VoiceTranscribeResponse> {
  const formData = new FormData();
  formData.append("audio", audioBlob, "recording.webm");
  formData.append("language", language);

  const res = await fetch(`${API_URL}/api/voice/transcribe`, {
    method: "POST",
    body: formData,
  });
  return parseResponse<VoiceTranscribeResponse>(res);
}

export async function synthesizeVoiceAudio(
  text: string,
  language: PreferredLanguage
): Promise<Blob> {
  const res = await fetch(`${API_URL}/api/voice/synthesize`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, language }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(
      (body && typeof body.detail === "string" && body.detail) ||
        `Voice synthesis failed with status ${res.status}`
    );
  }
  return res.blob();
}

export async function queryAssistant(payload: {
  farmer_id: string;
  field_id: string | null;
  question: string;
  language: PreferredLanguage;
  save_history: boolean;
}): Promise<AssistantQueryResponse> {
  const res = await fetch(`${API_URL}/api/assistant/query`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (res.status === 503) {
    const body = await res.json().catch(() => ({}));
    throw new AssistantUnavailableError(
      typeof body?.detail === "string"
        ? body.detail
        : "AI model is currently unavailable.",
      body?.provider_status,
      body?.grounded_context
    );
  }

  return parseResponse<AssistantQueryResponse>(res);
}
