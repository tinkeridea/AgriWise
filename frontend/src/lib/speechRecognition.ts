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

/**
 * Determine whether an incoming Home sample question should populate the
 * editable transcript box. Never overwrites a manually typed or edited
 * question, while allowing an empty box or a previous sample draft to update.
 */
export function resolveInitialQuestionDraft(
  currentTranscript: string,
  wasSamplePrefilled: boolean,
  initialQuestion?: string | null
): string | null {
  const incoming = initialQuestion?.trim() ?? "";
  if (!incoming) return null;
  if (!currentTranscript.trim() || wasSamplePrefilled) {
    return incoming;
  }
  return null;
}

export function mapSpeechError(
  errorCode: string,
  hasPartialTranscript: boolean,
  language: PreferredLanguage = "English"
): string {
  if (language === "Hindi") {
    const suffix = hasPartialTranscript
      ? " आपका बोला हुआ हिस्सा नीचे सुरक्षित है—आप इसे सुधारकर पूछ सकते हैं।"
      : " आप 'फिर से माइक चलाएं' दबा सकते हैं या नीचे लिखकर पूछ सकते हैं।";

    switch (errorCode) {
      case "not-allowed":
      case "service-not-allowed":
        return "माइक की अनुमति बंद है। ब्राउज़र सेटिंग में माइक चालू करें और फिर कोशिश करें, या नीचे लिखकर पूछें।";
      case "no-speech":
        return `कोई आवाज़ सुनाई नहीं दी।${suffix}`;
      case "audio-capture":
        return "माइक काम नहीं कर रहा है या किसी और ऐप में व्यस्त है। माइक जांचें और फिर कोशिश करें।";
      case "network":
        return `नेटवर्क की वजह से आवाज़ समझ नहीं आई।${suffix}`;
      case "language-not-supported":
        return "इस ब्राउज़र में यह भाषा अभी उपलब्ध नहीं है। कृपया नीचे लिखकर पूछें।";
      case "aborted":
        return `बोलना बीच में रुक गया।${suffix}`;
      default:
        return `माइक में दिक्कत आई।${suffix}`;
    }
  }

  if (language === "Hinglish") {
    const suffix = hasPartialTranscript
      ? " Aapka bola hua hissa neeche safe hai—aap ise theek karke poochh sakte hain."
      : " Aap 'Phir Se Mic Chalayein' dabayein ya neeche likhkar poochhein.";

    switch (errorCode) {
      case "not-allowed":
      case "service-not-allowed":
        return "Mic ki anumati band hai. Browser settings mein mic chalu karein aur phir koshish karein, ya neeche likhkar poochhein.";
      case "no-speech":
        return `Koi awaaz sunai nahi di.${suffix}`;
      case "audio-capture":
        return "Mic kaam nahi kar raha hai ya kisi aur app mein busy hai. Mic check karein aur phir koshish karein.";
      case "network":
        return `Network ki wajah se awaaz samajh nahi aayi.${suffix}`;
      case "language-not-supported":
        return "Is browser mein yeh bhasha abhi uplabdh nahi hai. Kripya neeche likhkar poochhein.";
      case "aborted":
        return `Bolna beech mein ruk gaya.${suffix}`;
      default:
        return `Mic mein dikkat aayi.${suffix}`;
    }
  }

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
