import { synthesizeVoiceAudio, type PreferredLanguage } from "@/lib/api";

export interface VoicePlaybackCallbacks {
  onLoading?: () => void;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (message: string) => void;
}

/**
 * Only return a browser SpeechSynthesisVoice if it is genuinely suitable for
 * Indian Hindi/Hinglish (`hi-IN`/`hi`) or Indian English (`en-IN`).
 * Never return an unsuitable fallback such as `en-US` for Hindi text.
 */
export function findSuitableIndianBrowserVoice(
  voices: SpeechSynthesisVoice[],
  language: PreferredLanguage
): SpeechSynthesisVoice | null {
  if (language === "Hindi" || language === "Hinglish") {
    return (
      voices.find((v) => v.lang.toLowerCase() === "hi-in") ??
      voices.find((v) => v.lang.toLowerCase().startsWith("hi")) ??
      null
    );
  }
  return (
    voices.find((v) => v.lang.toLowerCase() === "en-in") ??
    voices.find((v) => v.lang.toLowerCase().startsWith("en-in")) ??
    null
  );
}

/**
 * Strip literal Markdown formatting markers (e.g. `**text**`, `*text*`, `` `text` ``)
 * before UI rendering or TTS playback.
 */
export function cleanMarkdownMarkers(text: string): string {
  return text
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/__(.*?)__/g, "$1")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .trim();
}

function getPlaybackErrorMessage(
  kind: "playback_failed" | "autoplay_blocked" | "unavailable",
  language: PreferredLanguage
): string {
  if (language === "Hindi") {
    if (kind === "autoplay_blocked") {
      return "ब्राउज़र ने अपने आप आवाज़ चलाने से रोका है। सुनने के लिए 'सुनें' या 'फिर सुनें' दबाएं।";
    }
    if (kind === "playback_failed") {
      return "आवाज़ चलाने में समस्या आई। आप नीचे लिखा जवाब पढ़ सकते हैं।";
    }
    return "आवाज़ अभी उपलब्ध नहीं है। कृपया नीचे लिखा जवाब पढ़ें।";
  }

  if (language === "Hinglish") {
    if (kind === "autoplay_blocked") {
      return "Browser ne apne aap awaaz chalane se roka hai. Sunne ke liye 'Sunein' ya 'Phir Sunein' dabayein.";
    }
    if (kind === "playback_failed") {
      return "Awaaz chalane mein dikkat aayi. Aap neeche likha jawab padh sakte hain.";
    }
    return "Awaaz abhi uplabdh nahi hai. Kripya neeche likha jawab padhein.";
  }

  if (kind === "autoplay_blocked") {
    return "Browser blocked automatic audio playback. Tap Listen or Replay to hear the answer.";
  }
  if (kind === "playback_failed") {
    return "Audio playback failed. You can read the text answer below.";
  }
  return "Voice playback is temporarily unavailable. Please read the text answer below.";
}

export class VoicePlaybackController {
  private audio: HTMLAudioElement | null = null;
  private objectUrl: string | null = null;
  private aborted = false;

  stop(): void {
    this.aborted = true;
    if (this.audio) {
      // Clear event handlers before detaching src so stop() never triggers onerror.
      this.audio.oncanplay = null;
      this.audio.onplay = null;
      this.audio.onended = null;
      this.audio.onerror = null;
      this.audio.pause();
      this.audio.removeAttribute("src");
      this.audio.load();
      this.audio = null;
    }
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }

  private waitForAudioReady(audio: HTMLAudioElement): Promise<void> {
    if (audio.readyState >= 2) {
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
      const cleanup = () => {
        audio.removeEventListener("canplay", onCanPlay);
        audio.removeEventListener("error", onErr);
      };
      const onCanPlay = () => {
        cleanup();
        resolve();
      };
      const onErr = () => {
        cleanup();
        const code = audio.error?.code;
        const msg = audio.error?.message || "media decode error";
        reject(new Error(`Audio load error (code=${code ?? "unknown"}): ${msg}`));
      };
      audio.addEventListener("canplay", onCanPlay, { once: true });
      audio.addEventListener("error", onErr, { once: true });
    });
  }

  async play(
    text: string,
    language: PreferredLanguage,
    callbacks: VoicePlaybackCallbacks = {}
  ): Promise<void> {
    const cleaned = cleanMarkdownMarkers(text);
    if (!cleaned) return;

    this.stop();
    this.aborted = false;
    callbacks.onLoading?.();

    try {
      const rawBlob = await synthesizeVoiceAudio(cleaned, language);
      if (this.aborted) return;

      if (!rawBlob || rawBlob.size === 0) {
        throw new Error("Synthesized audio blob is empty.");
      }
      const mp3Blob =
        rawBlob.type && rawBlob.type.startsWith("audio/")
          ? rawBlob
          : new Blob([rawBlob], { type: "audio/mpeg" });

      const url = URL.createObjectURL(mp3Blob);
      this.objectUrl = url;
      const audio = new Audio(url);
      audio.preload = "auto";
      this.audio = audio;

      audio.onplay = () => callbacks.onStart?.();
      audio.onended = () => {
        this.stop();
        callbacks.onEnd?.();
      };
      audio.onerror = () => {
        const errCode = audio.error?.code;
        const errMsg = audio.error?.message;
        console.warn("Audio element playback error:", { errCode, errMsg });
        this.stop();
        callbacks.onError?.(
          getPlaybackErrorMessage("playback_failed", language)
        );
      };

      await this.waitForAudioReady(audio);
      if (this.aborted) return;

      await audio.play();
      return;
    } catch (err) {
      if (this.aborted) return;
      const isAutoplayBlocked =
        err instanceof DOMException && err.name === "NotAllowedError";
      console.warn("Voice playback error:", err);
      this.stop();

      if (isAutoplayBlocked) {
        callbacks.onError?.(
          getPlaybackErrorMessage("autoplay_blocked", language)
        );
        return;
      }

      // Fallback ONLY if the browser explicitly has a suitable Indian voice.
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        const voices = window.speechSynthesis.getVoices();
        const suitable = findSuitableIndianBrowserVoice(voices, language);
        if (suitable) {
          const utterance = new SpeechSynthesisUtterance(cleaned);
          utterance.voice = suitable;
          utterance.lang = suitable.lang;
          utterance.rate = 0.95;
          utterance.onstart = () => callbacks.onStart?.();
          utterance.onend = () => callbacks.onEnd?.();
          utterance.onerror = () =>
            callbacks.onError?.(
              getPlaybackErrorMessage("playback_failed", language)
            );
          window.speechSynthesis.speak(utterance);
          return;
        }
      }
      callbacks.onError?.(
        getPlaybackErrorMessage("unavailable", language)
      );
    }
  }
}
