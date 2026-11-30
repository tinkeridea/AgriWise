"""Voice Assistant and Speech service API endpoints."""

import base64
import binascii
import logging

from fastapi import APIRouter, File, Form, HTTPException, Response, UploadFile, status
from fastapi.responses import JSONResponse
import psycopg

logger = logging.getLogger("agriwise.assistant")

from app.assistant.context import (
    build_assistant_prompts,
    load_grounded_context,
    validate_assistant_answer,
)
from app.assistant.llm_provider import (
    GeminiProvider,
    LLMUnavailableError,
    get_all_llm_statuses,
)
from app.assistant.speech import (
    EdgeNeuralTTSService,
    GeminiTranscribeService,
    GoogleCloudSpeechService,
    SpeechServiceUnavailableError,
)
from app.config import get_settings
from app.models import (
    AssistantQueryRequest,
    AssistantQueryResponse,
    AssistantStatusResponse,
    GroundedContextResponse,
    LLMProviderStatusResponse,
    PreferredLanguage,
    SpeechProviderStatusResponse,
    SpeechSynthesizeRequest,
    SpeechTranscribeRequest,
    VoiceTranscribeResponse,
)
from app.satellite.ndvi import NDVI_SAFETY_DISCLAIMER

router = APIRouter(tags=["assistant"])


def _build_speech_status_response(settings) -> SpeechProviderStatusResponse:
    speech_status = GoogleCloudSpeechService(settings).get_status()
    return SpeechProviderStatusResponse(
        **speech_status.to_dict(),
        gemini_transcribe_enabled=bool(settings.gemini_api_key),
        gemini_transcribe_model=settings.gemini_transcribe_model,
    )


@router.get("/api/speech/status", response_model=SpeechProviderStatusResponse)
def get_speech_status() -> SpeechProviderStatusResponse:
    """Report Google Cloud Speech-to-Text and Text-to-Speech configuration state."""
    return _build_speech_status_response(get_settings())


@router.post("/api/voice/transcribe", response_model=VoiceTranscribeResponse)
async def transcribe_voice_with_gemini(
    audio: UploadFile = File(...),
    language: PreferredLanguage = Form(default="Hinglish"),
) -> VoiceTranscribeResponse:
    """Transcribe uploaded audio using Gemini 3.5 Transcribe without storing raw audio."""
    settings = get_settings()
    service = GeminiTranscribeService(
        api_key=settings.gemini_api_key,
        model=settings.gemini_transcribe_model,
    )
    if not service.is_available():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="GEMINI_API_KEY is not configured for Gemini speech transcription.",
        )

    audio_bytes = await audio.read()
    if not audio_bytes:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Uploaded audio file is empty.",
        )
    if len(audio_bytes) > 10 * 1024 * 1024:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Audio file exceeds 10 MB limit.",
        )

    try:
        result = service.transcribe(
            audio_bytes=audio_bytes,
            mime_type=audio.content_type or "audio/webm",
            language_hint=language,
        )
        return VoiceTranscribeResponse(
            transcript=result.transcript,
            detected_language=result.detected_language,
            provider=result.provider,
            model=result.model,
        )
    except SpeechServiceUnavailableError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        ) from exc


@router.post("/api/speech/transcribe")
def transcribe_audio(payload: SpeechTranscribeRequest) -> dict[str, str]:
    """Transcribe transient base64 audio via Google Cloud STT when configured; never store raw audio."""
    speech_service = GoogleCloudSpeechService(get_settings())
    try:
        raw_bytes = base64.b64decode(payload.audio_base64, validate=True)
    except (binascii.Error, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Invalid base64 audio payload.",
        ) from exc

    try:
        transcript = speech_service.transcribe(raw_bytes, payload.language)
        return {
            "transcript": transcript,
            "provider": "Google Cloud Speech-to-Text",
            "language": payload.language,
        }
    except SpeechServiceUnavailableError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc


@router.post("/api/speech/synthesize")
def synthesize_speech(payload: SpeechSynthesizeRequest) -> Response:
    """Synthesize speech via Google Cloud TTS when configured."""
    speech_service = GoogleCloudSpeechService(get_settings())
    try:
        audio_bytes = speech_service.synthesize(payload.text, payload.language)
        return Response(content=audio_bytes, media_type="audio/mpeg")
    except SpeechServiceUnavailableError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc


@router.post("/api/voice/synthesize")
async def synthesize_voice_neural(
    payload: SpeechSynthesizeRequest,
) -> Response:
    """Synthesize natural Indian Hindi/Hinglish speech using free neural TTS."""
    tts_service = EdgeNeuralTTSService(rate="-5%")
    try:
        audio_bytes = await tts_service.synthesize_async(
            payload.text, payload.language
        )
        return Response(content=audio_bytes, media_type="audio/mpeg")
    except SpeechServiceUnavailableError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc


@router.get("/api/assistant/status", response_model=AssistantStatusResponse)
def get_assistant_status() -> AssistantStatusResponse:
    """Report LLM (Ollama / Gemini) and Speech service availability."""
    settings = get_settings()
    active_provider, ollama_status, gemini_status = get_all_llm_statuses(settings)
    active_status = (
        ollama_status
        if active_provider.get_status().provider == "ollama"
        else gemini_status
    )
    return AssistantStatusResponse(
        active_llm=LLMProviderStatusResponse(**active_status.to_dict()),
        ollama=LLMProviderStatusResponse(**ollama_status.to_dict()),
        gemini=LLMProviderStatusResponse(**gemini_status.to_dict()),
        speech=_build_speech_status_response(settings),
    )


@router.post("/api/assistant/query", response_model=AssistantQueryResponse)
def query_assistant(payload: AssistantQueryRequest):
    """Answer a farmer's question grounded strictly in retrieved field observations."""
    settings = get_settings()

    try:
        with psycopg.connect(settings.database_url, connect_timeout=5) as conn:
            context = load_grounded_context(
                conn, payload.farmer_id, payload.field_id
            )
            active_provider, ollama_status, gemini_status = get_all_llm_statuses(
                settings
            )
            provider_status = active_provider.get_status()

            if not provider_status.available:
                logger.warning(
                    "Assistant query rejected (503): provider=%s unavailable (%s)",
                    provider_status.provider,
                    provider_status.reason,
                )
                return JSONResponse(
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                    content={
                        "detail": (
                            f"AI model is currently unavailable ({provider_status.reason}). "
                            "No AI answer was generated."
                        ),
                        "provider_status": provider_status.to_dict(),
                        "ollama": ollama_status.to_dict(),
                        "gemini": gemini_status.to_dict(),
                        "grounded_context": context.to_summary_dict(),
                    },
                )

            system_prompt, user_prompt = build_assistant_prompts(
                payload.question, payload.language, context
            )

            try:
                answer_text = active_provider.generate(system_prompt, user_prompt)
            except LLMUnavailableError as exc:
                if (
                    provider_status.provider == "ollama"
                    and gemini_status.available
                    and settings.llm_provider != "ollama_only"
                ):
                    logger.warning(
                        "Ollama generation failed (%s); falling back to Gemini (%s).",
                        exc,
                        gemini_status.model,
                    )
                    try:
                        gemini_fallback = GeminiProvider(
                            settings.gemini_api_key, settings.gemini_model
                        )
                        answer_text = gemini_fallback.generate(
                            system_prompt, user_prompt
                        )
                        provider_status = gemini_status
                    except LLMUnavailableError as fallback_exc:
                        exc = fallback_exc
                    else:
                        fallback_exc = None
                else:
                    fallback_exc = exc

                if "answer_text" not in locals():
                    logger.warning(
                        "Assistant generation failed (503) for provider=%s model=%s: %s",
                        provider_status.provider,
                        provider_status.model,
                        exc,
                    )
                    return JSONResponse(
                        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                        content={
                            "detail": f"AI model request failed: {exc}. No AI answer was generated.",
                            "provider_status": {
                                **provider_status.to_dict(),
                                "available": False,
                                "status": "unavailable",
                            },
                            "ollama": ollama_status.to_dict(),
                            "gemini": gemini_status.to_dict(),
                            "grounded_context": context.to_summary_dict(),
                        },
                    )

            answer_text = validate_assistant_answer(
                payload.question, answer_text, payload.language
            )

            saved_to_history = False
            if payload.save_history:
                with conn.cursor() as cur:
                    cur.execute(
                        """
                        INSERT INTO assistant_interactions (
                            farmer_id, field_id, language,
                            question_text, answer_text,
                            is_demo_context, model_name
                        )
                        VALUES (%s, %s, %s, %s, %s, %s, %s);
                        """,
                        (
                            str(payload.farmer_id),
                            context.field_id,
                            payload.language,
                            payload.question,
                            answer_text,
                            context.is_demo_data,
                            f"{provider_status.provider}:{provider_status.model}",
                        ),
                    )
                conn.commit()
                saved_to_history = True

            return AssistantQueryResponse(
                answer=answer_text,
                language=payload.language,
                provider=provider_status.provider,
                model=provider_status.model,
                saved_to_history=saved_to_history,
                grounded_context=GroundedContextResponse(**context.to_summary_dict()),
                safety_disclaimer=NDVI_SAFETY_DISCLAIMER,
            )
    except HTTPException:
        raise
    except psycopg.Error as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Database error: {exc}",
        ) from exc
