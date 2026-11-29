"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AssistantUnavailableError,
  getAssistantStatus,
  queryAssistant,
  transcribeVoiceAudio,
  type AssistantQueryResponse,
  type AssistantStatusResponse,
  type FarmerProfile,
  type FieldRecord,
  type GroundedContextSummary,
  type PreferredLanguage,
} from "@/lib/api";
import {
  extractSpeechResults,
  finalizeSessionTranscript,
  getRecognitionLocale,
  getSpeechSynthesisLocale,
  mapSpeechError,
  type HinglishRecognitionLocale,
  type SpeechResultListLike,
} from "@/lib/speechRecognition";

interface VoiceAssistantSectionProps {
  activeFarmer: FarmerProfile | null;
  fields: FieldRecord[];
  selectedFieldId: string | null;
  onSelectFieldId: (fieldId: string) => void;
  isFullScreen?: boolean;
  onToggleFullScreen?: () => void;
}

type VoiceFlowState =
  | "idle"
  | "requesting_permission"
  | "listening"
  | "transcribing"
  | "processing"
  | "success"
  | "error";

interface BrowserSpeechRecognitionEvent {
  resultIndex: number;
  results: SpeechResultListLike;
}

interface BrowserSpeechRecognitionErrorEvent {
  error: string;
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => BrowserSpeechRecognition;

const LANGUAGES: PreferredLanguage[] = ["Hindi", "Hinglish", "English"];

const SAMPLE_QUESTIONS: Array<{ label: string; text: string }> = [
  {
    label: "Hinglish Update",
    text: "Mere khet ka latest update kya hai?",
  },
  {
    label: "Latest NDVI",
    text: "What is the latest NDVI of my field?",
  },
  {
    label: "Change Since Last",
    text: "Pichhle observation se kya change hua?",
  },
  {
    label: "Condition Summary",
    text: "Explain my field's vegetation condition.",
  },
];

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export default function VoiceAssistantSection({
  activeFarmer,
  fields,
  selectedFieldId,
  onSelectFieldId,
  isFullScreen = false,
  onToggleFullScreen,
}: VoiceAssistantSectionProps) {
  const [mounted, setMounted] = useState(false);
  const [language, setLanguage] = useState<PreferredLanguage>("Hinglish");
  const [hinglishLocale, setHinglishLocale] =
    useState<HinglishRecognitionLocale>("hi-IN");
  const [languageInitializedForFarmer, setLanguageInitializedForFarmer] =
    useState<string | null>(null);

  const [assistantStatus, setAssistantStatus] =
    useState<AssistantStatusResponse | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  const [sttSupported, setSttSupported] = useState<boolean>(false);
  const [ttsSupported, setTtsSupported] = useState<boolean>(false);

  const [flowState, setFlowState] = useState<VoiceFlowState>("idle");
  const [transcript, setTranscript] = useState<string>("");
  const [liveSessionFinal, setLiveSessionFinal] = useState<string>("");
  const [liveSessionInterim, setLiveSessionInterim] = useState<string>("");
  const [saveConsent, setSaveConsent] = useState<boolean>(false);

  const [response, setResponse] = useState<AssistantQueryResponse | null>(null);
  const [unavailableInfo, setUnavailableInfo] = useState<{
    message: string;
    context?: GroundedContextSummary;
  } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [detectedLanguage, setDetectedLanguage] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const baseTranscriptRef = useRef<string>("");
  const sessionFinalRef = useRef<string>("");
  const sessionInterimRef = useRef<string>("");
  const userStoppedRef = useRef<boolean>(false);
  const sessionHadErrorRef = useRef<boolean>(false);
  const sessionCommittedRef = useRef<boolean>(false);

  const selectedField =
    fields.find((f) => f.id === selectedFieldId) ?? fields[0] ?? null;

  const activeRecognitionLocale = getRecognitionLocale(
    language,
    hinglishLocale
  );

  useEffect(() => {
    setMounted(true);
    const hasMediaRecorder =
      typeof window !== "undefined" &&
      typeof MediaRecorder !== "undefined" &&
      Boolean(navigator.mediaDevices?.getUserMedia);
    setSttSupported(getSpeechRecognitionCtor() !== null || hasMediaRecorder);
    setTtsSupported(
      typeof window !== "undefined" && "speechSynthesis" in window
    );
  }, []);

  useEffect(() => {
    if (isFullScreen) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }
    return undefined;
  }, [isFullScreen]);

  useEffect(() => {
    if (activeFarmer && languageInitializedForFarmer !== activeFarmer.id) {
      setLanguage(activeFarmer.preferred_language);
      setLanguageInitializedForFarmer(activeFarmer.id);
    }
  }, [activeFarmer, languageInitializedForFarmer]);

  const loadStatus = useCallback(async () => {
    setStatusError(null);
    try {
      const data = await getAssistantStatus();
      setAssistantStatus(data);
    } catch (err) {
      setStatusError(
        err instanceof Error
          ? err.message
          : "Unable to check assistant provider status."
      );
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const cleanupRecognition = useCallback((abortActive: boolean) => {
    const existing = recognitionRef.current;
    if (!existing) return;
    existing.onstart = null;
    existing.onresult = null;
    existing.onerror = null;
    existing.onend = null;
    recognitionRef.current = null;
    if (abortActive) {
      try {
        existing.abort();
      } catch {
        // Ignore abort errors on already-stopped instances
      }
    }
  }, []);

  const commitSessionTranscript = useCallback((): string => {
    const committed = finalizeSessionTranscript(
      baseTranscriptRef.current,
      sessionFinalRef.current,
      sessionInterimRef.current
    );
    if (!sessionCommittedRef.current) {
      sessionCommittedRef.current = true;
      setTranscript(committed);
      setLiveSessionFinal("");
      setLiveSessionInterim("");
    }
    return committed;
  }, []);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, []);

  const speakText = useCallback(
    (text: string, lang: PreferredLanguage) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        return;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      const targetLang = getSpeechSynthesisLocale(lang);
      utterance.lang = targetLang;
      const voices = window.speechSynthesis.getVoices();
      const matched =
        voices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase()) ??
        voices.find((v) =>
          v.lang.toLowerCase().startsWith(targetLang.split("-")[0])
        );
      if (matched) {
        utterance.voice = matched;
      }
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      setIsSpeaking(true);
      window.speechSynthesis.speak(utterance);
    },
    []
  );

  useEffect(() => {
    return () => {
      cleanupRecognition(true);
      stopSpeaking();
    };
  }, [cleanupRecognition, stopSpeaking]);

  const canUseGeminiTranscribe =
    Boolean(assistantStatus?.speech.gemini_transcribe_enabled) &&
    typeof window !== "undefined" &&
    typeof MediaRecorder !== "undefined" &&
    Boolean(navigator.mediaDevices?.getUserMedia);

  function stopMediaStream() {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
  }

  async function startGeminiRecording() {
    setFlowState("requesting_permission");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onerror = () => {
        stopMediaStream();
        setFlowState("error");
        setErrorMessage("Audio recording failed. Please retry or type your question.");
      };

      recorder.onstop = async () => {
        const mimeType = recorder.mimeType || "audio/webm";
        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
        audioChunksRef.current = [];
        stopMediaStream();

        if (audioBlob.size === 0) {
          setFlowState("error");
          setErrorMessage("No audio was captured. Please tap the mic and speak again.");
          return;
        }

        setFlowState("transcribing");
        setErrorMessage(null);
        try {
          const result = await transcribeVoiceAudio(audioBlob, language);
          setTranscript(result.transcript);
          setDetectedLanguage(result.detected_language);
          sessionCommittedRef.current = true;
          await submitQuestionText(result.transcript);
        } catch (err) {
          setFlowState("error");
          setErrorMessage(
            err instanceof Error
              ? `${err.message} You can retry or edit your question below.`
              : "Gemini transcription failed. Please retry or type your question."
          );
        }
      };

      recorder.start();
      setFlowState("listening");
    } catch {
      stopMediaStream();
      setFlowState("error");
      setErrorMessage(
        "Microphone access is blocked or unavailable. Allow microphone permission or type your question below."
      );
    }
  }

  async function startListening() {
    setErrorMessage(null);
    setUnavailableInfo(null);
    setDetectedLanguage(null);
    stopSpeaking();
    cleanupRecognition(true);

    if (canUseGeminiTranscribe) {
      await startGeminiRecording();
      return;
    }

    const SpeechCtor = getSpeechRecognitionCtor();
    if (!SpeechCtor) {
      setFlowState("error");
      setErrorMessage(
        "Voice recognition is not supported in this browser. Please use Chrome or Edge, or type your question in the transcript box below."
      );
      return;
    }

    if (typeof navigator !== "undefined" && navigator.permissions?.query) {
      try {
        setFlowState("requesting_permission");
        const permStatus = await navigator.permissions.query({
          name: "microphone" as PermissionName,
        });
        if (permStatus.state === "denied") {
          setFlowState("error");
          setErrorMessage(
            mapSpeechError("not-allowed", Boolean(transcript.trim()))
          );
          return;
        }
      } catch {
        // Proceed to SpeechRecognition.start() if permission query is unsupported.
      }
    }

    baseTranscriptRef.current = transcript.trim();
    sessionFinalRef.current = "";
    sessionInterimRef.current = "";
    userStoppedRef.current = false;
    sessionHadErrorRef.current = false;
    sessionCommittedRef.current = false;
    setLiveSessionFinal("");
    setLiveSessionInterim("");

    try {
      const recognition = new SpeechCtor();
      recognition.lang = activeRecognitionLocale;
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 3;

      recognition.onstart = () => {
        setFlowState("listening");
      };

      recognition.onresult = (event: BrowserSpeechRecognitionEvent) => {
        const extracted = extractSpeechResults(event.results);
        sessionFinalRef.current = extracted.finalText;
        sessionInterimRef.current = extracted.interimText;
        setLiveSessionFinal(extracted.finalText);
        setLiveSessionInterim(extracted.interimText);
      };

      recognition.onerror = (event: BrowserSpeechRecognitionErrorEvent) => {
        const committed = commitSessionTranscript();
        if (event.error === "aborted" && userStoppedRef.current) {
          setFlowState("idle");
          return;
        }
        sessionHadErrorRef.current = true;
        setFlowState("error");
        setErrorMessage(mapSpeechError(event.error, Boolean(committed.trim())));
      };

      recognition.onend = () => {
        commitSessionTranscript();
        cleanupRecognition(false);
        if (!sessionHadErrorRef.current) {
          setFlowState((prev) =>
            prev === "listening" || prev === "requesting_permission"
              ? "idle"
              : prev
          );
        }
      };

      recognitionRef.current = recognition;
      setFlowState("listening");
      recognition.start();
    } catch {
      cleanupRecognition(true);
      setFlowState("error");
      setErrorMessage(
        "Failed to start browser speech recognition. Please retry or type your question below."
      );
    }
  }

  function stopListening() {
    userStoppedRef.current = true;
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      mediaRecorderRef.current.stop();
      return;
    }
    commitSessionTranscript();
    try {
      recognitionRef.current?.stop();
    } catch {
      cleanupRecognition(false);
    }
    setFlowState("idle");
  }

  function handleRetryMic() {
    setErrorMessage(null);
    startListening();
  }

  async function submitQuestionText(rawQuestion: string) {
    if (!activeFarmer) return;
    const cleanQuestion = rawQuestion.trim();
    if (!cleanQuestion) {
      setFlowState("error");
      setErrorMessage("Speak or enter a question before submitting.");
      return;
    }

    setFlowState("processing");
    setErrorMessage(null);
    setUnavailableInfo(null);
    setResponse(null);
    stopSpeaking();

    try {
      const result = await queryAssistant({
        farmer_id: activeFarmer.id,
        field_id: selectedField?.id ?? null,
        question: cleanQuestion,
        language,
        save_history: saveConsent,
      });
      setResponse(result);
      setFlowState("success");
      if (ttsSupported) {
        speakText(result.answer, language);
      }
    } catch (err) {
      if (err instanceof AssistantUnavailableError) {
        setFlowState("error");
        setUnavailableInfo({
          message: err.message,
          context: err.groundedContext,
        });
      } else {
        setFlowState("error");
        setErrorMessage(
          err instanceof Error
            ? err.message
            : "Network error while contacting AgriWise assistant."
        );
      }
    }
  }

  async function handleSubmitQuestion(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (!activeFarmer) return;

    if (flowState === "listening") {
      stopListening();
    }

    const cleanQuestion = (
      sessionCommittedRef.current
        ? transcript
        : finalizeSessionTranscript(
            baseTranscriptRef.current,
            sessionFinalRef.current,
            sessionInterimRef.current
          ) || transcript
    ).trim();

    await submitQuestionText(cleanQuestion);
  }

  const displayedTranscript =
    flowState === "listening"
      ? finalizeSessionTranscript(
          baseTranscriptRef.current,
          liveSessionFinal,
          liveSessionInterim
        )
      : transcript;

  const voiceStageHeadline =
    flowState === "requesting_permission"
      ? "Checking microphone permission..."
      : flowState === "listening"
        ? canUseGeminiTranscribe
          ? "Recording audio..."
          : "I'm listening..."
        : flowState === "transcribing"
          ? "Transcribing with Gemini 3.5..."
          : flowState === "processing"
            ? "Understanding your question..."
            : isSpeaking
              ? "AgriWise is responding..."
              : flowState === "error" && (errorMessage || unavailableInfo)
                ? "Something needs attention"
                : "Tap the microphone to ask AgriWise";

  const voiceStageSubtitle =
    flowState === "listening"
      ? canUseGeminiTranscribe
        ? `Recording in ${language}. Tap Stop when you finish speaking to transcribe with Gemini 3.5.`
        : `Listening in ${language} (${activeRecognitionLocale}). Tap Stop when you finish speaking.`
      : flowState === "transcribing"
        ? "Converting speech to Hindi/Hinglish text via Gemini 3.5 Transcribe..."
        : flowState === "processing"
          ? `Checking ${selectedField ? selectedField.name : "your farm"} observations...`
          : isSpeaking
            ? "Reading your field update aloud. Tap Stop Speech anytime."
            : selectedField
              ? `Active field: ${selectedField.name} (${selectedField.crop_name}) · ${language} (${activeRecognitionLocale})`
              : `Language: ${language} (${activeRecognitionLocale})`;

  const assistantContent = (
    <div
      className={
        isFullScreen
          ? "flex min-h-[100dvh] w-full flex-col bg-gradient-to-b from-forest-950 via-forest-900 to-forest-950 text-warm-50"
          : "agri-surface-ivory agri-card-enter rounded-3xl p-5 sm:p-7"
      }
    >
      {/* Top Bar (Language, Field & Full-Screen Exit/Enter) */}
      <header
        className={
          isFullScreen
            ? "border-b border-white/10 bg-forest-950/75 px-4 py-3.5 backdrop-blur-md sm:px-8"
            : "flex flex-wrap items-center justify-between gap-4 border-b border-warm-200/80 pb-4"
        }
      >
        <div
          className={
            isFullScreen
              ? "mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3"
              : "flex w-full flex-wrap items-center justify-between gap-3"
          }
        >
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-limeaccent-400 text-xs font-bold text-forest-950 shadow-sm">
              AW
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  className={`text-base font-bold ${
                    isFullScreen ? "text-warm-50" : "text-forest-950"
                  }`}
                >
                  Ask AgriWise
                </h2>
                <span className="rounded-full bg-limeaccent-400 px-2.5 py-0.5 text-[11px] font-bold text-forest-950">
                  {language}
                </span>
              </div>
              <p
                className={`text-xs ${
                  isFullScreen ? "text-sage-200" : "text-forest-700"
                }`}
              >
                Voice-first guidance grounded in your field observations
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Language Selection */}
            <div
              role="group"
              aria-label="Assistant language"
              className={
                isFullScreen
                  ? "inline-flex rounded-xl border border-white/15 bg-forest-900/90 p-0.5"
                  : "inline-flex rounded-xl border border-warm-300 bg-warm-50 p-0.5"
              }
            >
              {LANGUAGES.map((lang) => (
                <button
                  key={lang}
                  type="button"
                  disabled={flowState === "listening"}
                  onClick={() => setLanguage(lang)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                    language === lang
                      ? isFullScreen
                        ? "bg-limeaccent-400 text-forest-950"
                        : "bg-forest-900 text-warm-50"
                      : isFullScreen
                        ? "text-sage-100 hover:bg-forest-800"
                        : "text-forest-800 hover:bg-warm-100"
                  } disabled:opacity-60`}
                >
                  {lang}
                </button>
              ))}
            </div>

            {/* Active Field Selection */}
            {fields.length > 0 && (
              <select
                aria-label="Field for voice assistant"
                value={selectedField?.id ?? ""}
                onChange={(e) => onSelectFieldId(e.target.value)}
                className={
                  isFullScreen
                    ? "rounded-xl border border-white/15 bg-forest-900/90 px-3 py-1.5 text-xs font-semibold text-warm-50 focus:border-limeaccent-400 focus:outline-none"
                    : "rounded-xl border border-warm-300 bg-warm-50 px-3 py-1.5 text-xs font-semibold text-forest-900 focus:border-forest-700 focus:outline-none"
                }
              >
                {fields.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} ({f.crop_name})
                  </option>
                ))}
              </select>
            )}

            {/* Full-Screen / Exit Full-Screen Button */}
            {onToggleFullScreen && (
              <button
                type="button"
                onClick={onToggleFullScreen}
                className={
                  isFullScreen
                    ? "rounded-xl border border-white/20 bg-forest-800 px-3.5 py-1.5 text-xs font-bold text-warm-50 transition hover:bg-forest-700"
                    : "rounded-xl border border-warm-300 bg-warm-50 px-3.5 py-1.5 text-xs font-semibold text-forest-900 transition hover:bg-warm-100"
                }
              >
                {isFullScreen ? "Exit Full Screen" : "Full Screen"}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Centered Full-Height Workspace */}
      <div
        className={
          isFullScreen
            ? "mx-auto flex w-full max-w-5xl flex-1 flex-col justify-between gap-5 px-4 py-5 sm:px-8 sm:py-6"
            : "mt-5 space-y-5"
        }
      >
        {/* Compact Status & Hinglish Locale Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold ${
                assistantStatus?.active_llm.available
                  ? isFullScreen
                    ? "border border-limeaccent-400/35 bg-forest-800/80 text-limeaccent-400"
                    : "border border-sage-300 bg-sage-100 text-forest-900"
                  : "border border-amber-400/40 bg-amber-100 text-amber-950"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  assistantStatus?.active_llm.available
                    ? "bg-limeaccent-400"
                    : "bg-amber-600"
                }`}
              />
              {assistantStatus
                ? assistantStatus.active_llm.available
                  ? "Assistant Ready"
                  : "Assistant Offline"
                : statusError
                  ? "Status Unavailable"
                  : "Checking Assistant..."}
            </span>

            <span
              className={
                isFullScreen
                  ? "rounded-full border border-white/15 bg-forest-900/70 px-3 py-1 text-sage-100"
                  : "rounded-full border border-warm-200 bg-warm-100 px-3 py-1 text-forest-800"
              }
            >
              {assistantStatus?.speech.gemini_transcribe_enabled
                ? "Gemini 3.5 Transcribe Ready"
                : assistantStatus?.speech.stt_enabled
                  ? "Cloud Speech Ready"
                  : sttSupported
                    ? `Browser Mic (${activeRecognitionLocale})`
                    : "Typing Mode (Browser Mic Unsupported)"}
            </span>
          </div>

          {language === "Hinglish" && !assistantStatus?.speech.stt_enabled && (
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={
                  isFullScreen ? "text-[11px] text-sage-200" : "text-[11px] text-forest-700"
                }
              >
                Hinglish locale:
              </span>
              <div
                className={
                  isFullScreen
                    ? "inline-flex rounded-lg border border-white/15 bg-forest-900 p-0.5"
                    : "inline-flex rounded-lg border border-warm-200 bg-warm-50 p-0.5"
                }
              >
                <button
                  type="button"
                  disabled={flowState === "listening"}
                  onClick={() => setHinglishLocale("hi-IN")}
                  className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                    hinglishLocale === "hi-IN"
                      ? isFullScreen
                        ? "bg-limeaccent-400 text-forest-950"
                        : "bg-forest-900 text-warm-50"
                      : isFullScreen
                        ? "text-sage-100"
                        : "text-forest-800"
                  }`}
                >
                  hi-IN (Hindi-mix)
                </button>
                <button
                  type="button"
                  disabled={flowState === "listening"}
                  onClick={() => setHinglishLocale("en-IN")}
                  className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                    hinglishLocale === "en-IN"
                      ? isFullScreen
                        ? "bg-limeaccent-400 text-forest-950"
                        : "bg-forest-900 text-warm-50"
                      : isFullScreen
                        ? "text-sage-100"
                        : "text-forest-800"
                  }`}
                >
                  en-IN (English-mix)
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Central Prominent Microphone Stage */}
        <section
          aria-label="Voice microphone controls"
          className={
            isFullScreen
              ? "agri-hero-surface relative flex flex-1 flex-col items-center justify-center overflow-hidden rounded-3xl border border-forest-700/70 px-6 py-7 text-center"
              : "agri-hero-surface relative flex flex-col items-center justify-center overflow-hidden rounded-2xl border border-forest-700/60 px-6 py-8 text-center text-warm-50"
          }
        >
          {/* Subtle Topographic Glow */}
          <svg
            aria-hidden="true"
            viewBox="0 0 800 260"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-25"
          >
            <path
              d="M0 190 Q 220 120 440 175 T 800 140"
              fill="none"
              stroke="#A3E635"
              strokeWidth="1.2"
            />
            <path
              d="M0 220 Q 240 160 480 210 T 800 185"
              fill="none"
              stroke="#DCE8DF"
              strokeWidth="1"
            />
          </svg>

          {/* Central Microphone Orb with Audio-Reactive Rings ONLY while listening */}
          <div className="relative z-10 flex h-32 w-32 items-center justify-center sm:h-36 sm:w-36">
            {flowState === "listening" && (
              <>
                <span
                  aria-hidden="true"
                  className="agri-mic-ring-1 pointer-events-none absolute inset-0 rounded-full border-2 border-limeaccent-400"
                />
                <span
                  aria-hidden="true"
                  className="agri-mic-ring-2 pointer-events-none absolute inset-0 rounded-full border-2 border-red-400"
                />
              </>
            )}

            <button
              type="button"
              disabled={
                !activeFarmer ||
                flowState === "processing" ||
                flowState === "transcribing"
              }
              onClick={
                flowState === "listening" ? stopListening : startListening
              }
              aria-label={
                flowState === "listening"
                  ? "Stop listening"
                  : "Tap the microphone to ask AgriWise"
              }
              className={`relative z-10 flex h-24 w-24 items-center justify-center rounded-full shadow-2xl transition duration-200 focus:outline-none focus:ring-4 focus:ring-limeaccent-400/50 sm:h-28 sm:w-28 ${
                flowState === "listening"
                  ? "scale-105 bg-red-500 text-white hover:bg-red-600"
                  : flowState === "processing" || flowState === "transcribing"
                    ? "bg-forest-700 text-limeaccent-400"
                    : "bg-gradient-to-br from-limeaccent-400 to-limeaccent-500 text-forest-950 hover:scale-105"
              } disabled:opacity-60`}
            >
              {flowState === "listening" ? (
                <svg
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  className="h-9 w-9"
                  aria-hidden="true"
                >
                  <rect x="6" y="6" width="12" height="12" rx="2" />
                </svg>
              ) : flowState === "processing" || flowState === "transcribing" ? (
                <span className="h-8 w-8 animate-spin rounded-full border-[3px] border-limeaccent-400 border-t-transparent" />
              ) : (
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  className="h-10 w-10"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v4M8 23h8"
                  />
                </svg>
              )}
            </button>
          </div>

          {/* Animated Soundwave Bars — ONLY rendered while actively listening */}
          {flowState === "listening" && (
            <div
              aria-hidden="true"
              className="relative z-10 mt-2 flex h-5 items-end justify-center gap-1"
            >
              <span className="agri-wave-bar h-3 w-1.5 rounded-full bg-limeaccent-400" />
              <span
                className="agri-wave-bar h-5 w-1.5 rounded-full bg-limeaccent-400"
                style={{ animationDelay: "120ms" }}
              />
              <span
                className="agri-wave-bar h-3.5 w-1.5 rounded-full bg-limeaccent-400"
                style={{ animationDelay: "240ms" }}
              />
              <span
                className="agri-wave-bar h-5 w-1.5 rounded-full bg-limeaccent-400"
                style={{ animationDelay: "360ms" }}
              />
              <span
                className="agri-wave-bar h-3 w-1.5 rounded-full bg-limeaccent-400"
                style={{ animationDelay: "480ms" }}
              />
            </div>
          )}

          {/* Clear Voice State Labels */}
          <div className="relative z-10 mt-3 max-w-lg space-y-1">
            <h3 className="text-xl font-bold tracking-tight text-warm-50 sm:text-2xl">
              {voiceStageHeadline}
            </h3>
            <p className="text-xs text-sage-200 sm:text-sm">
              {voiceStageSubtitle}
            </p>
          </div>

          {/* Working Stop / Retry / Playback Controls */}
          <div className="relative z-10 mt-4 flex flex-wrap items-center justify-center gap-2.5">
            {flowState === "listening" ? (
              <button
                type="button"
                onClick={stopListening}
                className="rounded-xl bg-red-500 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-red-600"
              >
                Stop Listening
              </button>
            ) : (
              <button
                type="button"
                onClick={handleRetryMic}
                disabled={!activeFarmer || flowState === "processing"}
                className="rounded-xl border border-limeaccent-400/40 bg-forest-950/60 px-4 py-2 text-xs font-semibold text-limeaccent-400 transition hover:bg-forest-800 disabled:opacity-50"
              >
                {transcript || flowState === "error" ? "Retry Mic" : "Start Mic"}
              </button>
            )}

            {isSpeaking && (
              <button
                type="button"
                onClick={stopSpeaking}
                className="rounded-xl border border-white/20 bg-forest-800 px-4 py-2 text-xs font-semibold text-warm-50 transition hover:bg-forest-700"
              >
                Stop Speech
              </button>
            )}

            {isFullScreen && onToggleFullScreen && (
              <button
                type="button"
                onClick={onToggleFullScreen}
                className="rounded-xl border border-white/15 bg-forest-950/40 px-4 py-2 text-xs font-medium text-sage-100 transition hover:bg-forest-800"
              >
                Exit Full Screen
              </button>
            )}
          </div>
        </section>

        {/* Transcript & Response Split Area (Fits cleanly on Desktop & Mobile) */}
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Editable Transcript Panel */}
          <form
            onSubmit={handleSubmitQuestion}
            className="agri-surface-ivory flex flex-col justify-between gap-3 rounded-2xl p-5 text-forest-900 lg:col-span-6"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="voice-transcript"
                  className="text-xs font-bold uppercase tracking-wider text-forest-800"
                >
                  Your Question (Editable Transcript)
                </label>
                {transcript && flowState !== "listening" && (
                  <button
                    type="button"
                    onClick={() => {
                      setTranscript("");
                      setErrorMessage(null);
                    }}
                    className="text-[11px] font-semibold text-forest-700 hover:text-forest-950"
                  >
                    Clear
                  </button>
                )}
              </div>

              <textarea
                id="voice-transcript"
                rows={3}
                readOnly={flowState === "listening"}
                value={displayedTranscript}
                onChange={(e) => setTranscript(e.target.value)}
                placeholder={`Speak with the microphone or type your question in ${language}...`}
                className="w-full rounded-xl border border-warm-300 bg-warm-50 px-3.5 py-2.5 text-sm text-forest-950 focus:border-forest-700 focus:outline-none"
              />

              {flowState === "listening" && liveSessionInterim && (
                <p className="text-[11px] text-forest-700">
                  Hearing: <span className="italic">{liveSessionInterim}</span>
                </p>
              )}

              {!sttSupported && (
                <p className="rounded-lg border border-warm-300 bg-warm-100 px-3 py-2 text-[11px] text-forest-800">
                  Browser speech-to-text is unavailable here. Type or edit your
                  question above and submit.
                </p>
              )}

              {/* Quick Sample Question Chips */}
              <div className="flex flex-wrap items-center gap-1.5">
                {SAMPLE_QUESTIONS.map((sample) => (
                  <button
                    key={sample.text}
                    type="button"
                    disabled={flowState === "listening"}
                    onClick={() => {
                      setTranscript(sample.text);
                      setErrorMessage(null);
                    }}
                    className="rounded-full border border-warm-300 bg-warm-50 px-2.5 py-1 text-[11px] font-medium text-forest-900 transition hover:bg-limeaccent-100 disabled:opacity-50"
                  >
                    {sample.text}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-warm-200/80 pt-3">
              <label className="flex items-center gap-2 text-[11px] text-forest-800">
                <input
                  type="checkbox"
                  checked={saveConsent}
                  onChange={(e) => setSaveConsent(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-forest-700 text-forest-900"
                />
                <span>Save question text (optional)</span>
              </label>

              <button
                type="submit"
                disabled={
                  !activeFarmer ||
                  flowState === "processing" ||
                  !displayedTranscript.trim()
                }
                className="rounded-xl bg-forest-900 px-5 py-2 text-xs font-bold text-warm-50 shadow-sm transition hover:bg-forest-800 disabled:opacity-50"
              >
                {flowState === "processing" ? "Understanding..." : "Ask AgriWise"}
              </button>
            </div>
          </form>

          {/* Response / Error / Empty Panel */}
          <div className="agri-surface-sage flex flex-col justify-between rounded-2xl p-5 text-forest-900 lg:col-span-6">
            {errorMessage && (
              <div className="rounded-xl border border-red-300 bg-red-50 p-4 text-xs text-red-900">
                <p className="font-bold">Could Not Complete Voice Step</p>
                <p className="mt-1">{errorMessage}</p>
              </div>
            )}

            {unavailableInfo && (
              <div className="space-y-3">
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950">
                  <p className="font-bold">
                    Assistant Service Unavailable — No Answer Generated
                  </p>
                  <p className="mt-1">
                    The AI assistant is offline right now. Your saved field
                    summary below is still available.
                  </p>
                </div>

                {unavailableInfo.context && (
                  <div className="agri-earth-inset rounded-xl p-3.5 text-xs text-forest-900">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold">
                        {unavailableInfo.context.field_name ?? "No field"}
                      </span>
                      <span className="rounded-full bg-limeaccent-400 px-2 py-0.5 text-[10px] font-bold text-forest-950">
                        {unavailableInfo.context.is_demo_data
                          ? "DEMO DATA"
                          : unavailableInfo.context.data_mode.toUpperCase()}
                      </span>
                    </div>
                    {unavailableInfo.context.latest_observation && (
                      <p className="mt-1.5 text-forest-800">
                        Latest ({unavailableInfo.context.latest_observation.observation_date}):{" "}
                        Average NDVI{" "}
                        {unavailableInfo.context.latest_observation.ndvi_avg !== null
                          ? unavailableInfo.context.latest_observation.ndvi_avg.toFixed(2)
                          : "Unavailable"}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            {response ? (
              <div className="flex h-full flex-col justify-between gap-3">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-forest-950">
                        AgriWise Answer ({response.language})
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          response.grounded_context.is_demo_data
                            ? "bg-limeaccent-400 text-forest-950"
                            : "bg-forest-900 text-warm-50"
                        }`}
                      >
                        {response.grounded_context.is_demo_data
                          ? "DEMO DATA"
                          : `${response.grounded_context.data_mode} data`}
                      </span>
                    </div>

                    {ttsSupported && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            speakText(response.answer, response.language)
                          }
                          className="rounded-lg bg-forest-900 px-3 py-1 text-xs font-semibold text-warm-50 hover:bg-forest-800"
                        >
                          {isSpeaking ? "Replay" : "Speak"}
                        </button>
                        <button
                          type="button"
                          disabled={!isSpeaking}
                          onClick={stopSpeaking}
                          className="rounded-lg border border-sage-300 bg-warm-50 px-3 py-1 text-xs font-semibold text-forest-900 hover:bg-warm-100 disabled:opacity-50"
                        >
                          Stop
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="agri-earth-inset rounded-xl p-4">
                    <p className="whitespace-pre-line text-sm leading-relaxed text-forest-950">
                      {response.answer}
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5 text-[11px] text-forest-800">
                  {response.grounded_context.latest_observation && (
                    <p>
                      <strong>Observation Used:</strong>{" "}
                      {response.grounded_context.field_name} ·{" "}
                      {
                        response.grounded_context.latest_observation
                          .observation_date
                      }{" "}
                      · NDVI{" "}
                      {response.grounded_context.latest_observation.ndvi_avg !==
                      null
                        ? response.grounded_context.latest_observation.ndvi_avg.toFixed(
                            2
                          )
                        : "Unavailable"}
                    </p>
                  )}
                  <p>
                    <strong>Note:</strong> {response.safety_disclaimer}
                  </p>
                </div>
              </div>
            ) : !errorMessage && !unavailableInfo ? (
              <div className="flex h-full flex-col items-center justify-center py-6 text-center">
                <p className="text-sm font-bold text-forest-950">
                  AgriWise Response Panel
                </p>
                <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-sage-700">
                  Tap the microphone, review your question, and submit to hear
                  and read a response based on your field&apos;s stored
                  observations.
                </p>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );

  if (isFullScreen && mounted) {
    return createPortal(
      <div
        role="dialog"
        aria-modal="true"
        aria-label="AgriWise Full-Screen Voice Assistant"
        className="fixed inset-0 z-50 overflow-y-auto"
      >
        {assistantContent}
      </div>,
      document.body
    );
  }

  return <section id="voice-assistant">{assistantContent}</section>;
}
