import type { PreferredLanguage } from "@/lib/api";

export type HinglishRecognitionLocale = "hi-IN" | "en-IN";

export interface SpeechResultAlternativeLike {
  transcript?: string;
}

export interface SpeechResultItemLike {
  isFinal: boolean;
  length?: number;
  [index: number]: SpeechResultAlternativeLike | undefined;
}

export interface SpeechResultListLike {
  length: number;
  [index: number]: SpeechResultItemLike | undefined;
}

export interface ExtractedSpeechTranscript {
  finalText: string;
  interimText: string;
}

export function getRecognitionLocale(
  language: PreferredLanguage,
  hinglishLocale: HinglishRecognitionLocale = "hi-IN"
): string {
  if (language === "Hindi") return "hi-IN";
  if (language === "English") return "en-IN";
  return hinglishLocale;
}

export function getSpeechSynthesisLocale(language: PreferredLanguage): string {
  return language === "Hindi" ? "hi-IN" : "en-IN";
}

function normalizeWhitespace(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

/**
 * Rebuild final and interim transcripts from the full SpeechRecognitionResultList
 * to avoid duplicate words or interim text overwriting finalized segments.
 */
export function extractSpeechResults(
  results: SpeechResultListLike | null | undefined
): ExtractedSpeechTranscript {
  if (!results || results.length <= 0) {
    return { finalText: "", interimText: "" };
  }

  const finalParts: string[] = [];
  const interimParts: string[] = [];

  for (let i = 0; i < results.length; i += 1) {
    const item = results[i];
    if (!item) continue;
    const raw = item[0]?.transcript ?? "";
    const cleaned = normalizeWhitespace(raw);
    if (!cleaned) continue;

    if (item.isFinal) {
      finalParts.push(cleaned);
    } else {
      interimParts.push(cleaned);
    }
  }

  return {
    finalText: normalizeWhitespace(finalParts.join(" ")),
    interimText: normalizeWhitespace(interimParts.join(" ")),
  };
}

/**
 * Combine base text (pre-existing in editor), finalized recognition text,
 * and any remaining unfinalized interim text when recognition stops/ends.
 */
export function finalizeSessionTranscript(
  baseTranscript: string,
  finalText: string,
  interimText: string
): string {
  const parts: string[] = [];
  const base = normalizeWhitespace(baseTranscript);
  const fin = normalizeWhitespace(finalText);
  const interim = normalizeWhitespace(interimText);

  if (base) parts.push(base);
  if (fin) parts.push(fin);
  if (interim && !fin.endsWith(interim)) {
    parts.push(interim);
  }

  return normalizeWhitespace(parts.join(" "));
}

export function mapSpeechError(
  errorCode: string,
  hasPartialTranscript: boolean
): string {
  const suffix = hasPartialTranscript
    ? " Your partial transcript was preserved below—you can edit it or retry."
    : " You can tap Retry Mic or type your question below.";

  switch (errorCode) {
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone permission was denied or blocked by the browser. Allow microphone access in browser settings and retry.";
    case "no-speech":
      return `No speech was detected before the mic timed out.${suffix}`;
    case "audio-capture":
      return "No working microphone was detected or the audio device is busy. Check your mic settings and retry.";
    case "network":
      return `Browser speech recognition could not reach its speech service (network error).${suffix}`;
    case "language-not-supported":
      return "The selected recognition locale is not supported by this browser. Try switching the Hinglish locale or editing text manually.";
    case "aborted":
      return `Speech recognition stopped early.${suffix}`;
    default:
      return `Speech recognition error (${errorCode}).${suffix}`;
  }
}
