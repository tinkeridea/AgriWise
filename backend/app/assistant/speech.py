"""Separated speech-to-text and text-to-speech service interfaces."""

import importlib.util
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
