"""Separated speech-to-text and text-to-speech service interfaces."""

import base64
import importlib.util
import json
import urllib.error
import urllib.request
from abc import ABC, abstractmethod
from dataclasses import dataclass
from pathlib import Path

from app.config import Settings, get_settings


class SpeechServiceUnavailableError(RuntimeError):
    """Raised when Google Cloud Speech services are requested without credentials."""


@dataclass(frozen=True)
class SpeechProviderStatus:
    """Explicit configuration state for Google Cloud STT/TTS and browser fallback."""

    stt_provider: str
    stt_enabled: bool
    stt_status: str
    stt_fallback: str
    tts_provider: str
    tts_enabled: bool
    tts_status: str
    tts_fallback: str
    credentials_configured: bool
    reason: str

    def to_dict(self) -> dict[str, object]:
        return {
            "stt_provider": self.stt_provider,
            "stt_enabled": self.stt_enabled,
            "stt_status": self.stt_status,
            "stt_fallback": self.stt_fallback,
            "tts_provider": self.tts_provider,
            "tts_enabled": self.tts_enabled,
            "tts_status": self.tts_status,
            "tts_fallback": self.tts_fallback,
            "credentials_configured": self.credentials_configured,
            "reason": self.reason,
        }


class SpeechToTextService(ABC):
    """Interface for converting transient audio input into text."""

    @abstractmethod
    def transcribe(self, audio_bytes: bytes, language: str) -> str:
        """Transcribe audio bytes without persisting raw audio."""


class TextToSpeechService(ABC):
    """Interface for synthesizing spoken audio from text."""

    @abstractmethod
    def synthesize(self, text: str, language: str) -> bytes:
        """Synthesize audio bytes from text."""


def _has_module(module_name: str) -> bool:
    try:
        return importlib.util.find_spec(module_name) is not None
    except ModuleNotFoundError:
        return False


class GoogleCloudSpeechService(SpeechToTextService, TextToSpeechService):
    """Google Cloud Speech-to-Text and Text-to-Speech integration wrapper."""

    def __init__(self, settings: Settings | None = None) -> None:
        self.settings = settings or get_settings()

    def get_status(self) -> SpeechProviderStatus:
        creds_path = self.settings.google_application_credentials
        creds_exist = bool(creds_path) and Path(creds_path).is_file()
        stt_sdk = _has_module("google.cloud.speech")
        tts_sdk = _has_module("google.cloud.texttospeech")

        if not creds_path:
            return SpeechProviderStatus(
                stt_provider="Google Cloud Speech-to-Text",
                stt_enabled=False,
                stt_status="disabled",
                stt_fallback="Browser Web Speech API (SpeechRecognition)",
                tts_provider="Google Cloud Text-to-Speech",
                tts_enabled=False,
                tts_status="disabled",
                tts_fallback="Browser Web Speech API (SpeechSynthesis)",
                credentials_configured=False,
                reason=(
                    "GOOGLE_APPLICATION_CREDENTIALS is not configured. "
                    "Google Cloud STT/TTS are disabled; using browser-native speech fallback where supported."
                ),
            )

        if not creds_exist:
            return SpeechProviderStatus(
                stt_provider="Google Cloud Speech-to-Text",
                stt_enabled=False,
                stt_status="disabled",
                stt_fallback="Browser Web Speech API (SpeechRecognition)",
                tts_provider="Google Cloud Text-to-Speech",
                tts_enabled=False,
                tts_status="disabled",
                tts_fallback="Browser Web Speech API (SpeechSynthesis)",
                credentials_configured=False,
                reason=(
                    "GOOGLE_APPLICATION_CREDENTIALS file does not exist on disk. "
                    "Google Cloud STT/TTS are disabled; using browser-native speech fallback."
                ),
            )

        if not (stt_sdk and tts_sdk):
            return SpeechProviderStatus(
                stt_provider="Google Cloud Speech-to-Text",
                stt_enabled=False,
                stt_status="disabled",
                stt_fallback="Browser Web Speech API (SpeechRecognition)",
                tts_provider="Google Cloud Text-to-Speech",
                tts_enabled=False,
                tts_status="disabled",
                tts_fallback="Browser Web Speech API (SpeechSynthesis)",
                credentials_configured=True,
                reason=(
                    "Google Cloud credentials exist, but google-cloud-speech / "
                    "google-cloud-texttospeech SDKs are not installed. Using browser-native fallback."
                ),
            )

        return SpeechProviderStatus(
            stt_provider="Google Cloud Speech-to-Text",
            stt_enabled=True,
            stt_status="ready",
            stt_fallback="Browser Web Speech API (SpeechRecognition)",
            tts_provider="Google Cloud Text-to-Speech",
            tts_enabled=True,
            tts_status="ready",
            tts_fallback="Browser Web Speech API (SpeechSynthesis)",
            credentials_configured=True,
            reason="Google Cloud Speech-to-Text and Text-to-Speech are configured.",
        )

    def transcribe(self, audio_bytes: bytes, language: str) -> str:
        status = self.get_status()
        if not status.stt_enabled:
            raise SpeechServiceUnavailableError(status.reason)
        if not audio_bytes:
            raise ValueError("Audio payload cannot be empty.")

        from google.cloud import speech  # type: ignore[import-not-found]

        lang_map = {"Hindi": "hi-IN", "Hinglish": "hi-IN", "English": "en-IN"}
        client = speech.SpeechClient()
        audio = speech.RecognitionAudio(content=audio_bytes)
        config = speech.RecognitionConfig(
            language_code=lang_map.get(language, "en-IN"),
            alternative_language_codes=["en-IN", "hi-IN"],
        )
        response = client.recognize(config=config, audio=audio)
        transcripts = [
            result.alternatives[0].transcript
            for result in response.results
            if result.alternatives
        ]
        return " ".join(transcripts).strip()

    def synthesize(self, text: str, language: str) -> bytes:
        status = self.get_status()
        if not status.tts_enabled:
            raise SpeechServiceUnavailableError(status.reason)
        if not text.strip():
            raise ValueError("Text to synthesize cannot be empty.")

        from google.cloud import texttospeech  # type: ignore[import-not-found]

        lang_map = {"Hindi": "hi-IN", "Hinglish": "en-IN", "English": "en-IN"}
        client = texttospeech.TextToSpeechClient()
        synthesis_input = texttospeech.SynthesisInput(text=text)
        voice = texttospeech.VoiceSelectionParams(
            language_code=lang_map.get(language, "en-IN"),
        )
        audio_config = texttospeech.AudioConfig(
            audio_encoding=texttospeech.AudioEncoding.MP3
        )
        response = client.synthesize_speech(
            input=synthesis_input, voice=voice, audio_config=audio_config
        )
        return bytes(response.audio_content)


GEMINI_TRANSCRIBE_VOCABULARY = (
    "AgriWise",
    "NDVI",
    "Sentinel-2",
    "satellite",
    "irrigation",
    "soil moisture",
    "crop health",
    "wheat",
    "rice",
    "paddy",
    "mustard",
)


@dataclass(frozen=True)
class GeminiTranscriptionResult:
    """Structured transcription output from Gemini speech transcription."""

    transcript: str
    detected_language: str | None = None
    provider: str = "gemini"
    model: str = "gemini-3.5-transcribe"


class GeminiTranscribeService:
    """Transient speech transcription via Gemini API (never logs or stores audio/keys)."""

    def __init__(
        self,
        api_key: str,
        model: str = "gemini-3.5-transcribe",
        timeout: float = 30.0,
    ) -> None:
        self.api_key = api_key.strip()
        self.model = model.strip() or "gemini-3.5-transcribe"
        self.timeout = timeout

    def is_available(self) -> bool:
        return bool(self.api_key)

    def _build_instruction(self, language_hint: str) -> str:
        vocab = ", ".join(GEMINI_TRANSCRIBE_VOCABULARY)
        return (
            "Transcribe the farmer's spoken audio accurately. "
            f"Preferred/expected language context: {language_hint}. "
            "Support Hindi, Hinglish (code-mixed Hindi and English), and English naturally. "
            "Preserve natural English agricultural and technical terms as spoken instead of translating them into Hindi. "
            f"Pay special attention to domain vocabulary: {vocab}. "
            "Output only the spoken transcript text."
        )

    def transcribe(
        self,
        audio_bytes: bytes,
        mime_type: str = "audio/webm",
        language_hint: str = "Hinglish",
    ) -> GeminiTranscriptionResult:
        if not self.is_available():
            raise SpeechServiceUnavailableError(
                "GEMINI_API_KEY is not configured for Gemini transcription."
            )
        if not audio_bytes:
            raise ValueError("Audio payload cannot be empty.")

        clean_mime = (mime_type or "audio/webm").split(";")[0].strip() or "audio/webm"
        encoded_audio = base64.b64encode(audio_bytes).decode("ascii")
        url = (
            "https://generativelanguage.googleapis.com/v1beta/models/"
            f"{self.model}:generateContent"
        )
        # gemini-3.5-transcribe rejects systemInstruction and JSON responseMimeType,
        # so pass transcription instructions + vocabulary inline in contents.
        payload = json.dumps(
            {
                "contents": [
                    {
                        "role": "user",
                        "parts": [
                            {"text": self._build_instruction(language_hint)},
                            {
                                "inlineData": {
                                    "mimeType": clean_mime,
                                    "data": encoded_audio,
                                }
                            },
                        ],
                    }
                ],
                "generationConfig": {
                    "temperature": 0.0,
                },
            }
        ).encode("utf-8")

        req = urllib.request.Request(
            url,
            data=payload,
            headers={
                "Content-Type": "application/json",
                "x-goog-api-key": self.api_key,
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=self.timeout) as resp:
                data = json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as exc:
            raise RuntimeError(
                f"Gemini transcription failed with HTTP {exc.code}."
            ) from exc
        except (urllib.error.URLError, TimeoutError, OSError, ValueError) as exc:
            raise RuntimeError("Gemini transcription request failed.") from exc

        candidates = data.get("candidates") or []
        if not candidates:
            raise RuntimeError("Gemini transcription returned no candidates.")
        parts = (candidates[0].get("content") or {}).get("parts") or []
        raw_text = "".join(str(part.get("text", "")) for part in parts).strip()
        if not raw_text:
            raise ValueError(
                "No speech was detected in the recording. Please speak clearly and try again."
            )

        transcript = raw_text
        detected_language: str | None = language_hint
        try:
            parsed = json.loads(raw_text)
            if isinstance(parsed, dict):
                transcript = str(parsed.get("transcript", "")).strip()
                lang_val = parsed.get("detected_language")
                if lang_val:
                    detected_language = str(lang_val).strip()
        except ValueError:
            pass

        if not transcript:
            raise ValueError(
                "No speech was detected in the recording. Please speak clearly and try again."
            )

        return GeminiTranscriptionResult(
            transcript=transcript,
            detected_language=detected_language,
            provider="gemini",
            model=self.model,
        )


class EdgeNeuralTTSService:
    """Free Indian Hindi/Hinglish neural TTS using Microsoft Edge Neural voices."""

    VOICE_MAP = {
        "Hindi": "hi-IN-SwaraNeural",
        "Hinglish": "hi-IN-SwaraNeural",
        "English": "en-IN-NeerjaNeural",
    }

    def __init__(self, rate: str = "-5%") -> None:
        self.rate = rate

    def get_voice_for_language(self, language: str) -> str:
        return self.VOICE_MAP.get(language, "hi-IN-SwaraNeural")

    async def synthesize_async(self, text: str, language: str = "Hinglish") -> bytes:
        cleaned = text.strip()
        if not cleaned:
            raise ValueError("Text to synthesize cannot be empty.")

        try:
            import edge_tts  # type: ignore[import-not-found]
        except ImportError as exc:
            raise SpeechServiceUnavailableError(
                "edge-tts package is not installed."
            ) from exc

        voice = self.get_voice_for_language(language)
        try:
            communicate = edge_tts.Communicate(
                cleaned, voice=voice, rate=self.rate
            )
            chunks: list[bytes] = []
            async for chunk in communicate.stream():
                if chunk.get("type") == "audio" and chunk.get("data"):
                    chunks.append(chunk["data"])
            audio_bytes = b"".join(chunks)
        except Exception as exc:
            raise SpeechServiceUnavailableError(
                f"Neural Hindi TTS synthesis failed: {exc}"
            ) from exc

        if not audio_bytes:
            raise SpeechServiceUnavailableError(
                "Neural Hindi TTS returned empty audio."
            )
        return audio_bytes
