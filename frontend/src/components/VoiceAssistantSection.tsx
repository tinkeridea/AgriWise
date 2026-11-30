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
  mapSpeechError,
  resolveInitialQuestionDraft,
  type SpeechResultListLike,
} from "@/lib/speechRecognition";
import { getVoiceCopy } from "@/lib/voiceLocalization";
import {
  cleanMarkdownMarkers,
  VoicePlaybackController,
} from "@/lib/voicePlayback";

interface VoiceAssistantSectionProps {
  activeFarmer: FarmerProfile | null;
  fields: FieldRecord[];
  selectedFieldId: string | null;
  onSelectFieldId: (fieldId: string) => void;
  onLanguageChange?: (language: PreferredLanguage) => void;
  initialQuestion?: string | null;
  onConsumeInitialQuestion?: () => void;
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

const LANGUAGE_OPTIONS: Array<{ value: PreferredLanguage; label: string }> = [
  { value: "Hindi", label: "हिंदी" },
  { value: "Hinglish", label: "Hinglish" },
  { value: "English", label: "English" },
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
  onLanguageChange,
  initialQuestion,
  onConsumeInitialQuestion,
  isFullScreen = false,
  onToggleFullScreen,
}: VoiceAssistantSectionProps) {
  const [mounted, setMounted] = useState(false);

  const [assistantStatus, setAssistantStatus] =
    useState<AssistantStatusResponse | null>(null);

  const [sttSupported, setSttSupported] = useState<boolean>(false);
  const [ttsSupported, setTtsSupported] = useState<boolean>(false);

  const [flowState, setFlowState] = useState<VoiceFlowState>("idle");
  const [transcript, setTranscript] = useState<string>("");
  const [transcriptReady, setTranscriptReady] = useState<boolean>(false);
  const [liveSessionFinal, setLiveSessionFinal] = useState<string>("");
  const [liveSessionInterim, setLiveSessionInterim] = useState<string>("");
  const [saveConsent, setSaveConsent] = useState<boolean>(false);

  const [response, setResponse] = useState<AssistantQueryResponse | null>(null);
  const [unavailableInfo, setUnavailableInfo] = useState<{
    message: string;
    context?: GroundedContextSummary;
  } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [ttsLoading, setTtsLoading] = useState<boolean>(false);
  const [hasPlayedAudio, setHasPlayedAudio] = useState<boolean>(false);
  const [ttsError, setTtsError] = useState<string | null>(null);
  const [showTechnicalDetails, setShowTechnicalDetails] =
    useState<boolean>(false);
  const [playbackController] = useState(() => new VoicePlaybackController());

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
  const wasSamplePrefilledRef = useRef<boolean>(false);
  const responsePanelRef = useRef<HTMLDivElement | null>(null);

  const language: PreferredLanguage =
    activeFarmer?.preferred_language ?? "Hinglish";
  const copy = getVoiceCopy(language);

  const selectedField =
    fields.find((f) => f.id === selectedFieldId) ?? fields[0] ?? null;
  const selectedFieldLabel = selectedField
    ? `${selectedField.name} (${selectedField.crop_name})`
    : null;

  const activeRecognitionLocale = getRecognitionLocale(language, "hi-IN");

  useEffect(() => {
    setMounted(true);
    const hasMediaRecorder =
      typeof window !== "undefined" &&
      typeof MediaRecorder !== "undefined" &&
      Boolean(navigator.mediaDevices?.getUserMedia);
    setSttSupported(getSpeechRecognitionCtor() !== null || hasMediaRecorder);
    setTtsSupported(true);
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

  const loadStatus = useCallback(async () => {
    try {
      const data = await getAssistantStatus();
      setAssistantStatus(data);
    } catch {
      // Status check failure is handled gracefully via queryAssistant 503 fallback.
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
    playbackController.stop();
    setTtsLoading(false);
    setIsSpeaking(false);
  }, [playbackController]);

  const speakText = useCallback(
    (text: string, lang: PreferredLanguage) => {
      if (!text.trim()) return;
      setTtsError(null);
      void playbackController.play(text, lang, {
        onLoading: () => {
          setTtsLoading(true);
          setIsSpeaking(false);
        },
        onStart: () => {
          setTtsLoading(false);
          setIsSpeaking(true);
          setHasPlayedAudio(true);
        },
        onEnd: () => {
          setTtsLoading(false);
          setIsSpeaking(false);
        },
        onError: (msg) => {
          setTtsLoading(false);
          setIsSpeaking(false);
          setTtsError(msg);
        },
      });
    },
    [playbackController]
  );

  useEffect(() => {
    return () => {
      cleanupRecognition(true);
      stopSpeaking();
    };
  }, [cleanupRecognition, stopSpeaking]);

  useEffect(() => {
    const incoming = initialQuestion?.trim() ?? "";
    if (!incoming) return;
    if (
      flowState === "listening" ||
      flowState === "requesting_permission" ||
      flowState === "transcribing" ||
      flowState === "processing"
    ) {
      return;
    }

    const nextDraft = resolveInitialQuestionDraft(
      transcript,
      wasSamplePrefilledRef.current,
      incoming
    );
    if (nextDraft) {
      stopSpeaking();
      setErrorMessage(null);
      setUnavailableInfo(null);
      setTranscript(nextDraft);
      wasSamplePrefilledRef.current = true;
      sessionCommittedRef.current = true;
      setFlowState("idle");
      setTranscriptReady(true);
    }
    onConsumeInitialQuestion?.();
  }, [
    initialQuestion,
    onConsumeInitialQuestion,
    flowState,
    transcript,
    stopSpeaking,
  ]);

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
        setErrorMessage(copy.recordingFailedError);
      };

      recorder.onstop = async () => {
        const mimeType = recorder.mimeType || "audio/webm";
        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
        audioChunksRef.current = [];
        stopMediaStream();

        if (audioBlob.size === 0) {
          setFlowState("error");
          setErrorMessage(copy.noAudioCapturedError);
          return;
        }

        setFlowState("transcribing");
        setErrorMessage(null);
        try {
          const result = await transcribeVoiceAudio(audioBlob, language);
          setTranscript(result.transcript);
          sessionCommittedRef.current = true;
          await submitQuestionText(result.transcript);
        } catch {
          setFlowState("error");
          setErrorMessage(copy.transcriptionFailedError);
        }
      };

      recorder.start();
      setFlowState("listening");
    } catch {
      stopMediaStream();
      setFlowState("error");
      setErrorMessage(copy.micBlockedError);
    }
  }

  async function startListening() {
    setErrorMessage(null);
    setUnavailableInfo(null);
    setTranscriptReady(false);
    wasSamplePrefilledRef.current = false;
    stopSpeaking();
    cleanupRecognition(true);

    if (canUseGeminiTranscribe) {
      await startGeminiRecording();
      return;
    }

    const SpeechCtor = getSpeechRecognitionCtor();
    if (!SpeechCtor) {
      setFlowState("error");
      setErrorMessage(copy.browserUnsupportedError);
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
            mapSpeechError("not-allowed", Boolean(transcript.trim()), language)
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
        setErrorMessage(
          mapSpeechError(event.error, Boolean(committed.trim()), language)
        );
      };

      recognition.onend = () => {
        const committed = commitSessionTranscript();
        cleanupRecognition(false);
        if (!sessionHadErrorRef.current) {
          setTranscriptReady(Boolean(committed.trim()));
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
      setErrorMessage(copy.browserStartFailedError);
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
    const committed = commitSessionTranscript();
    try {
      recognitionRef.current?.stop();
    } catch {
      cleanupRecognition(false);
    }
    setTranscriptReady(Boolean(committed.trim()));
    setFlowState("idle");
  }

  function handleRetryMic() {
    setErrorMessage(null);
    startListening();
  }

  function scrollResponseIntoViewOnMobile() {
    if (typeof window === "undefined" || window.innerWidth >= 1024) return;
    window.requestAnimationFrame(() => {
      responsePanelRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    });
  }

  async function submitQuestionText(rawQuestion: string) {
    if (!activeFarmer) return;
    const cleanQuestion = rawQuestion.trim();
    if (!cleanQuestion) {
      setFlowState("error");
      setErrorMessage(copy.emptyQuestionError);
      return;
    }

    setFlowState("processing");
    setTranscriptReady(false);
    wasSamplePrefilledRef.current = false;
    setErrorMessage(null);
    setUnavailableInfo(null);
    setResponse(null);
    setHasPlayedAudio(false);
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
      scrollResponseIntoViewOnMobile();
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
        setErrorMessage(copy.networkError);
      }
      scrollResponseIntoViewOnMobile();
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

  const isBusyMicFlow =
    flowState === "requesting_permission" ||
    flowState === "transcribing" ||
    flowState === "processing";

  const showTranscriptReady =
    flowState === "idle" &&
    transcriptReady &&
    Boolean(transcript.trim()) &&
    !isBusyMicFlow &&
    !ttsLoading &&
    !isSpeaking &&
    !(errorMessage || unavailableInfo);

  const voiceStageHeadline =
    flowState === "requesting_permission"
      ? copy.stagePermissionHeadline
      : flowState === "listening"
        ? copy.stageListeningHeadline
        : flowState === "transcribing" || flowState === "processing"
          ? copy.stageProcessingHeadline
          : ttsLoading
            ? copy.stagePreparingAudioHeadline
            : isSpeaking
              ? copy.stageSpeakingHeadline
              : flowState === "error" && (errorMessage || unavailableInfo)
                ? copy.stageErrorHeadline
                : showTranscriptReady
                  ? copy.stageTranscriptReadyHeadline
                  : copy.stageIdleHeadline;

  const voiceStageSubtitle =
    flowState === "requesting_permission"
      ? copy.stagePermissionSubtitle
      : flowState === "listening"
        ? copy.stageListeningSubtitle
        : flowState === "transcribing" || flowState === "processing"
          ? copy.stageProcessingSubtitle(selectedFieldLabel)
          : ttsLoading
            ? copy.stagePreparingAudioSubtitle
            : isSpeaking
              ? copy.stageSpeakingSubtitle
              : flowState === "error" && (errorMessage || unavailableInfo)
                ? copy.stageErrorSubtitle
                : showTranscriptReady
                  ? copy.stageTranscriptReadySubtitle
                  : copy.stageIdleSubtitle(selectedFieldLabel);

  const assistantContent = (
    <div
      className={
        isFullScreen
          ? "flex min-h-[100dvh] w-full flex-col overflow-x-hidden bg-gradient-to-b from-forest-950 via-forest-900 to-forest-950 text-warm-50"
          : "agri-surface-ivory agri-card-enter overflow-x-hidden rounded-3xl p-4 sm:p-7"
      }
    >
      {/* Top Bar (Field & Full-Screen Toggle; Language Switcher in Full-Screen) */}
      <header
        className={
          isFullScreen
            ? "border-b border-white/10 bg-forest-950/75 px-4 py-3 backdrop-blur-md sm:px-8"
            : "flex flex-wrap items-center justify-between gap-3 border-b border-warm-200/80 pb-3.5"
        }
      >
        <div
          className={
            isFullScreen
              ? "mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3"
              : "flex w-full flex-wrap items-center justify-between gap-3"
          }
        >
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-limeaccent-400 text-xs font-bold text-forest-950 shadow-sm">
              AW
            </div>
            <div className="min-w-0">
              <h2
                className={`truncate text-base font-bold ${
                  isFullScreen ? "text-warm-50" : "text-forest-950"
                }`}
              >
                {copy.headerTitle}
              </h2>
              <p
                className={`text-xs ${
                  isFullScreen ? "text-sage-200" : "text-forest-700"
                }`}
              >
                {copy.headerSubtitle}
              </p>
            </div>
          </div>

          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            {/* Language Switcher shown in Full-Screen mode (synced with Dashboard header) */}
            {isFullScreen && onLanguageChange && (
              <div
                role="group"
                aria-label={copy.languageAriaLabel}
                className="inline-flex rounded-xl border border-white/15 bg-forest-900/90 p-0.5"
              >
                {LANGUAGE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={language === opt.value}
                    disabled={flowState === "listening"}
                    onClick={() => onLanguageChange(opt.value)}
                    className={`min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      language === opt.value
                        ? "bg-limeaccent-400 text-forest-950"
                        : "text-sage-100 hover:bg-forest-800"
                    } disabled:opacity-60`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}

            {/* Active Field Selection */}
            {fields.length > 0 && (
              <select
                aria-label={copy.fieldAriaLabel}
                value={selectedField?.id ?? ""}
                onChange={(e) => onSelectFieldId(e.target.value)}
                className={
                  isFullScreen
                    ? "min-h-[44px] max-w-full flex-1 rounded-xl border border-white/15 bg-forest-900/90 px-3 py-2 text-xs font-semibold text-warm-50 focus:border-limeaccent-400 focus:outline-none sm:flex-initial"
                    : "min-h-[44px] max-w-full flex-1 rounded-xl border border-warm-300 bg-warm-50 px-3 py-2 text-xs font-semibold text-forest-900 focus:border-forest-700 focus:outline-none sm:flex-initial"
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
                    ? "min-h-[44px] rounded-xl border border-white/20 bg-forest-800 px-3.5 py-2 text-xs font-bold text-warm-50 transition hover:bg-forest-700"
                    : "min-h-[44px] rounded-xl border border-warm-300 bg-warm-50 px-3.5 py-2 text-xs font-semibold text-forest-900 transition hover:bg-warm-100"
                }
              >
                {isFullScreen ? copy.fullScreenExit : copy.fullScreenEnter}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Centered Workspace */}
      <div
        className={
          isFullScreen
            ? "mx-auto flex w-full max-w-5xl flex-1 flex-col justify-between gap-4 px-4 py-4 sm:px-8 sm:py-6"
            : "mt-4 space-y-4"
        }
      >
        {/* Central Prominent Microphone Stage */}
        <section
          aria-label={copy.micAriaStart}
          className={
            isFullScreen
              ? "agri-hero-surface relative flex flex-1 flex-col items-center justify-center overflow-hidden rounded-3xl border border-forest-700/70 px-4 py-6 text-center sm:px-6 sm:py-7"
              : "agri-hero-surface relative flex flex-col items-center justify-center overflow-hidden rounded-2xl border border-forest-700/60 px-4 py-6 text-center text-warm-50 sm:px-6 sm:py-7"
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
          <div className="relative z-10 flex h-28 w-28 items-center justify-center sm:h-32 sm:w-32">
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
              disabled={!activeFarmer || isBusyMicFlow}
              onClick={
                flowState === "listening" ? stopListening : startListening
              }
              aria-label={
                flowState === "listening"
                  ? copy.micAriaStop
                  : copy.micAriaStart
              }
              className={`relative z-10 flex h-24 w-24 items-center justify-center rounded-full shadow-2xl transition duration-200 focus:outline-none focus:ring-4 focus:ring-limeaccent-400/50 sm:h-28 sm:w-28 ${
                flowState === "listening"
                  ? "scale-105 bg-red-500 text-white hover:bg-red-600"
                  : isBusyMicFlow || ttsLoading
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
              ) : isBusyMicFlow || ttsLoading ? (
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

          {/* Clear Localized Voice State Labels */}
          <div className="relative z-10 mt-3 max-w-lg space-y-1">
            <h3 className="text-xl font-bold tracking-tight text-warm-50 sm:text-2xl">
              {voiceStageHeadline}
            </h3>
            <p className="text-xs text-sage-200 sm:text-sm">
              {voiceStageSubtitle}
            </p>
          </div>

          {/* Contextual Stop / Error Retry / Manual Ask Controls */}
          {(flowState === "listening" ||
            flowState === "error" ||
            showTranscriptReady) && (
            <div className="relative z-10 mt-4 flex flex-wrap items-center justify-center gap-2.5">
              {flowState === "listening" && (
                <button
                  type="button"
                  onClick={stopListening}
                  className="min-h-[44px] rounded-xl bg-red-500 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-red-600"
                >
                  {copy.stopListeningButton}
                </button>
              )}

              {flowState === "error" && (
                <button
                  type="button"
                  onClick={handleRetryMic}
                  disabled={!activeFarmer || isBusyMicFlow}
                  className="min-h-[44px] rounded-xl border border-limeaccent-400/50 bg-forest-950/70 px-5 py-2.5 text-sm font-semibold text-limeaccent-400 transition hover:bg-forest-800 disabled:opacity-50"
                >
                  {copy.retryMicButton}
                </button>
              )}

              {showTranscriptReady && (
                <button
                  type="button"
                  disabled={
                    !activeFarmer ||
                    isBusyMicFlow ||
                    !displayedTranscript.trim()
                  }
                  onClick={() => void handleSubmitQuestion()}
                  className="min-h-[44px] rounded-xl bg-limeaccent-400 px-5 py-2.5 text-sm font-bold text-forest-950 shadow-md transition hover:bg-limeaccent-500 disabled:opacity-50"
                >
                  {copy.askButton}
                </button>
              )}
            </div>
          )}
        </section>

        {/* Transcript & Response Split Area */}
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Editable Transcript Panel */}
          <form
            onSubmit={handleSubmitQuestion}
            className="agri-surface-ivory flex min-w-0 flex-col justify-between gap-3 rounded-2xl p-4 text-forest-900 sm:p-5 lg:col-span-6"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="voice-transcript"
                  className="text-xs font-bold tracking-wide text-forest-800"
                >
                  {copy.questionLabel}
                </label>
                {transcript && flowState !== "listening" && (
                  <button
                    type="button"
                    onClick={() => {
                      setTranscript("");
                      setErrorMessage(null);
                      setTranscriptReady(false);
                      wasSamplePrefilledRef.current = false;
                    }}
                    className="min-h-[36px] rounded-lg px-2.5 py-1 text-xs font-semibold text-forest-700 hover:bg-warm-100 hover:text-forest-950"
                  >
                    {copy.clearButton}
                  </button>
                )}
              </div>

              <textarea
                id="voice-transcript"
                rows={2}
                readOnly={flowState === "listening"}
                value={displayedTranscript}
                onChange={(e) => {
                  const val = e.target.value;
                  setTranscript(val);
                  wasSamplePrefilledRef.current = false;
                  if (!val.trim()) {
                    setTranscriptReady(false);
                  }
                }}
                placeholder={copy.questionPlaceholder}
                className="w-full rounded-xl border border-warm-300 bg-warm-50 px-3.5 py-2.5 text-sm text-forest-950 focus:border-forest-700 focus:outline-none"
              />

              {flowState === "listening" && liveSessionInterim && (
                <p className="text-xs text-forest-700">
                  {copy.hearingLabel}{" "}
                  <span className="italic">{liveSessionInterim}</span>
                </p>
              )}

              {!sttSupported && (
                <p className="rounded-lg border border-warm-300 bg-warm-100 px-3 py-2 text-xs text-forest-800">
                  {copy.typingModeNotice}
                </p>
              )}

              {/* Quick One-Tap Sample Questions */}
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-forest-700">
                  {copy.sampleHeading}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {copy.sampleQuestions.map((sampleText) => (
                    <button
                      key={sampleText}
                      type="button"
                      disabled={
                        !activeFarmer ||
                        flowState === "listening" ||
                        isBusyMicFlow
                      }
                      onClick={() => {
                        setTranscript(sampleText);
                        setErrorMessage(null);
                        void submitQuestionText(sampleText);
                      }}
                      className="min-h-[44px] rounded-full border border-warm-300 bg-warm-50 px-3.5 py-2 text-left text-xs font-medium text-forest-900 transition hover:bg-limeaccent-100 disabled:opacity-50"
                    >
                      {sampleText}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-warm-200/80 pt-3">
              <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-xs text-forest-800">
                <input
                  type="checkbox"
                  checked={saveConsent}
                  onChange={(e) => setSaveConsent(e.target.checked)}
                  className="h-4 w-4 rounded border-forest-700 text-forest-900"
                />
                <span>{copy.saveConsentLabel}</span>
              </label>

              <button
                type="submit"
                disabled={
                  !activeFarmer ||
                  isBusyMicFlow ||
                  !displayedTranscript.trim()
                }
                className="min-h-[44px] rounded-xl bg-forest-900 px-5 py-2.5 text-sm font-bold text-warm-50 shadow-sm transition hover:bg-forest-800 disabled:opacity-50"
              >
                {isBusyMicFlow ? copy.askingButton : copy.askButton}
              </button>
            </div>
          </form>

          {/* Response / Error / Empty Panel */}
          <div
            ref={responsePanelRef}
            className="agri-surface-sage flex min-w-0 flex-col justify-between rounded-2xl p-4 text-forest-900 sm:p-5 lg:col-span-6"
          >
            {errorMessage && (
              <div className="rounded-xl border border-red-300 bg-red-50 p-4 text-xs text-red-900 sm:text-sm">
                <p className="font-bold">{copy.errorTitle}</p>
                <p className="mt-1">{errorMessage}</p>
              </div>
            )}

            {unavailableInfo && (
              <div className="space-y-3">
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 sm:text-sm">
                  <p className="font-bold">{copy.offlineTitle}</p>
                  <p className="mt-1">{copy.offlineBody}</p>
                </div>

                {unavailableInfo.context && (
                  <div className="agri-earth-inset rounded-xl p-3.5 text-xs text-forest-900">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold">
                        {unavailableInfo.context.field_name ??
                          copy.noFieldLabel}
                      </span>
                      <span className="rounded-full bg-limeaccent-400 px-2 py-0.5 text-[10px] font-bold text-forest-950">
                        {unavailableInfo.context.is_demo_data
                          ? copy.demoDataBadge
                          : copy.realDataBadge}
                      </span>
                    </div>
                    {unavailableInfo.context.latest_observation && (
                      <p className="mt-1.5 text-forest-800">
                        {copy.latestLabel} (
                        {
                          unavailableInfo.context.latest_observation
                            .observation_date
                        }
                        ): NDVI{" "}
                        {unavailableInfo.context.latest_observation.ndvi_avg !==
                        null
                          ? unavailableInfo.context.latest_observation.ndvi_avg.toFixed(
                              2
                            )
                          : copy.unavailableLabel}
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
                      <span className="text-xs font-bold tracking-wide text-forest-950 sm:text-sm">
                        {copy.answerHeading}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          response.grounded_context.is_demo_data
                            ? "bg-limeaccent-400 text-forest-950"
                            : "bg-forest-900 text-warm-50"
                        }`}
                      >
                        {response.grounded_context.is_demo_data
                          ? copy.demoDataBadge
                          : copy.realDataBadge}
                      </span>
                    </div>

                    {ttsSupported && (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={ttsLoading}
                          onClick={() =>
                            speakText(response.answer, response.language)
                          }
                          className="min-h-[44px] rounded-xl bg-forest-900 px-4 py-2 text-sm font-semibold text-warm-50 transition hover:bg-forest-800 disabled:opacity-60"
                        >
                          {ttsLoading
                            ? copy.preparingAudioButton
                            : hasPlayedAudio
                              ? copy.replayButton
                              : copy.listenButton}
                        </button>
                        {(isSpeaking || ttsLoading) && (
                          <button
                            type="button"
                            onClick={stopSpeaking}
                            className="min-h-[44px] rounded-xl border border-sage-300 bg-warm-50 px-4 py-2 text-sm font-semibold text-forest-900 transition hover:bg-warm-100"
                          >
                            {copy.stopAudioButton}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                  {ttsError && (
                    <p className="mt-1.5 text-xs text-red-700">{ttsError}</p>
                  )}

                  <div className="agri-earth-inset rounded-xl p-4">
                    <p className="whitespace-pre-line break-words text-sm leading-relaxed text-forest-950 sm:text-base">
                      {cleanMarkdownMarkers(response.answer)}
                    </p>
                  </div>
                </div>

                {response.grounded_context.is_demo_data && (
                  <div className="rounded-lg border border-limeaccent-500/50 bg-limeaccent-100/60 px-3 py-2 text-xs font-medium text-forest-950">
                    {copy.demoDataNotice}
                  </div>
                )}

                <div className="space-y-2 text-xs text-forest-800">
                  <button
                    type="button"
                    aria-expanded={showTechnicalDetails}
                    onClick={() => setShowTechnicalDetails((prev) => !prev)}
                    className="min-h-[44px] rounded-xl border border-warm-300 bg-white px-3.5 py-2 text-xs font-semibold text-forest-900 hover:bg-warm-100"
                  >
                    {showTechnicalDetails
                      ? copy.hideTechnicalDetails
                      : copy.showTechnicalDetails}
                  </button>

                  {showTechnicalDetails && (
                    <div className="space-y-1 rounded-xl border border-warm-200 bg-warm-50 p-3 text-xs text-forest-900">
                      <p>
                        <strong>Field:</strong>{" "}
                        {response.grounded_context.field_name ?? "None"} ·{" "}
                        <strong>Data Mode:</strong>{" "}
                        {response.grounded_context.data_mode.toUpperCase()}
                      </p>
                      {response.grounded_context.latest_observation && (
                        <>
                          <p>
                            <strong>Observation Date:</strong>{" "}
                            {
                              response.grounded_context.latest_observation
                                .observation_date
                            }{" "}
                            · <strong>NDVI:</strong>{" "}
                            {response.grounded_context.latest_observation
                              .ndvi_avg !== null
                              ? response.grounded_context.latest_observation.ndvi_avg.toFixed(
                                  4
                                )
                              : "Unavailable"}
                          </p>
                          <p>
                            <strong>Source:</strong>{" "}
                            {
                              response.grounded_context.latest_observation
                                .source
                            }
                            {response.grounded_context.latest_observation
                              .cloud_cover_pct !== null && (
                              <>
                                {" "}
                                · <strong>Cloud Cover:</strong>{" "}
                                {response.grounded_context.latest_observation.cloud_cover_pct.toFixed(
                                  2
                                )}
                                %
                              </>
                            )}
                          </p>
                        </>
                      )}
                    </div>
                  )}

                  <p>
                    <strong>{copy.noteLabel}</strong>{" "}
                    {response.safety_disclaimer}
                  </p>
                </div>
              </div>
            ) : !errorMessage && !unavailableInfo ? (
              <div className="flex h-full flex-col items-center justify-center py-6 text-center">
                <p className="text-sm font-bold text-forest-950">
                  {copy.emptyPanelTitle}
                </p>
                <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-sage-700">
                  {copy.emptyPanelBody}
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
