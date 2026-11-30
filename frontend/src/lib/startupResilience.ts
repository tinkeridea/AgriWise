import type { FarmerProfile, PreferredLanguage } from "@/lib/api";

export const LANGUAGE_STORAGE_KEY = "agriwise_preferred_language";
export const PREFERENCE_META_STORAGE_KEY = "agriwise_preferred_language_meta";

export interface StoredLanguagePreference {
  language: PreferredLanguage;
  farmerId: string;
  pendingSync: boolean;
}

export function isPreferredLanguage(value: unknown): value is PreferredLanguage {
  return value === "Hindi" || value === "Hinglish" || value === "English";
}

export function parseStoredLanguagePreference(
  rawMeta: string | null
): StoredLanguagePreference | null {
  if (!rawMeta) return null;
  try {
    const parsed: unknown = JSON.parse(rawMeta);
    if (!parsed || typeof parsed !== "object") return null;
    const obj = parsed as Record<string, unknown>;
    if (
      !isPreferredLanguage(obj.language) ||
      typeof obj.farmerId !== "string" ||
      obj.farmerId.trim().length === 0 ||
      typeof obj.pendingSync !== "boolean"
    ) {
      return null;
    }
    return {
      language: obj.language,
      farmerId: obj.farmerId,
      pendingSync: obj.pendingSync,
    };
  } catch {
    return null;
  }
}

export function readStoredLanguagePreference(): StoredLanguagePreference | null {
  if (typeof window === "undefined") return null;
  try {
    return parseStoredLanguagePreference(
      window.localStorage.getItem(PREFERENCE_META_STORAGE_KEY)
    );
  } catch {
    return null;
  }
}

export function readStoredPreferredLanguage(): PreferredLanguage | null {
  const meta = readStoredLanguagePreference();
  if (meta) return meta.language;
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return isPreferredLanguage(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function writeStoredLanguagePreference(
  pref: StoredLanguagePreference
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, pref.language);
    window.localStorage.setItem(
      PREFERENCE_META_STORAGE_KEY,
      JSON.stringify(pref)
    );
  } catch {
    // Ignore storage errors in restricted environments
  }
}

/**
 * Resolve the initial active farmer and effective language from server data:
 * 1. Keep `prevActiveFarmer` if still present (preserves selection on retry).
 * 2. Otherwise restore `stored.farmerId` if present in `farmers`.
 * 3. Otherwise fall back to `farmers[0]`.
 *
 * Language resolution:
 * - Only apply `stored.language` when `stored.pendingSync === true` AND
 *   `stored.farmerId === chosen.id` (an offline/failed PATCH waiting to sync).
 * - Otherwise trust the server's `chosen.preferred_language`.
 */
export function resolveInitialFarmer(
  farmers: FarmerProfile[],
  prevActiveFarmer: FarmerProfile | null,
  stored: StoredLanguagePreference | null
): FarmerProfile | null {
  if (farmers.length === 0) return null;

  const prevMatch = prevActiveFarmer
    ? farmers.find((f) => f.id === prevActiveFarmer.id)
    : undefined;
  const storedMatch =
    !prevMatch && stored?.farmerId
      ? farmers.find((f) => f.id === stored.farmerId)
      : undefined;

  const chosen = prevMatch ?? storedMatch ?? farmers[0];

  if (
    stored &&
    stored.pendingSync === true &&
    stored.farmerId === chosen.id
  ) {
    return {
      ...chosen,
      preferred_language: stored.language,
    };
  }

  return chosen;
}
