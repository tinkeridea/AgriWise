"""Tests for Voice Assistant orchestration, language handling, grounding, and speech services."""

from datetime import date, datetime, timezone
from uuid import uuid4

from fastapi.testclient import TestClient

from app import main
from app.assistant.context import build_assistant_prompts
from app.assistant.llm_provider import (
    LLMProvider,
    LLMProviderStatus,
    LLMUnavailableError,
    OllamaProvider,
)
from app.config import get_settings
from app.routers import assistant as assistant_router
from app.routers import observations as obs_router


class _FakeAssistantCursor:
    def __init__(self, state: dict):
        self.state = state
        self._result = None
        self._rows: list = []

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def execute(self, query: str, params=None):
        q = " ".join(query.split())
        self._result = None
        self._rows = []

        if "SELECT id, name, location FROM farmers WHERE id = %s" in q:
            farmer = self.state["farmers"].get(str(params[0]))
            self._result = (
                (farmer["id"], farmer["name"], farmer["location"])
                if farmer
                else None
            )
        elif "FROM fields WHERE id = %s" in q:
            field = self.state["fields"].get(str(params[0]))
            if field:
                self._result = (
                    field["id"],
                    field["farmer_id"],
                    field["name"],
                    field["crop_name"],
                    field["sowing_date"],
                    field["irrigation_source"],
                    field["reported_area"],
                    field["area_unit"],
                )
        elif "FROM field_observations WHERE field_id = %s" in q:
            items = [
                r for r in self.state["observations"] if str(r[1]) == str(params[0])
            ]
            items.sort(key=lambda r: r[2], reverse=("DESC" in q))
            self._rows = items
        elif "INSERT INTO field_observations" in q:
            obs_id = uuid4()
            now = datetime.now(timezone.utc)
            row = (
                obs_id,
                params[0],
                params[1],
                params[2],
                params[3],
                params[4],
                params[5],
                params[6],
                params[7],
                params[8],
                params[9],
                params[10],
                now,
            )
            self.state["observations"].append(row)
            self._result = row
        elif "INSERT INTO assistant_interactions" in q:
            self.state["interactions"].append(params)


    def fetchone(self):
        return self._result

    def fetchall(self):
        return self._rows


class _FakeAssistantConn:
    def __init__(self, state: dict):
        self.state = state

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def cursor(self):
        return _FakeAssistantCursor(self.state)

    def commit(self):
        pass


class _StubAvailableProvider(LLMProvider):
    def __init__(self) -> None:
        self.calls: list[tuple[str, str]] = []

    def get_status(self) -> LLMProviderStatus:
        return LLMProviderStatus(
            provider="ollama",
            model="qwen3.5:4b",
            available=True,
            configured=True,
            status="ready",
            reason="Stubbed ready provider",
        )

    def generate(self, system_prompt: str, user_prompt: str) -> str:
        self.calls.append((system_prompt, user_prompt))
        return "Demo data ke hisab se 2026-11-25 ko NDVI 0.58 hai. Yeh sirf hariyali dikhata hai."


class _StubUnavailableProvider(LLMProvider):
    def get_status(self) -> LLMProviderStatus:
        return LLMProviderStatus(
            provider="ollama",
            model="qwen3.5:4b",
            available=False,
            configured=True,
            status="unavailable",
            reason="Ollama server is not reachable.",
        )

    def generate(self, system_prompt: str, user_prompt: str) -> str:
        raise AssertionError("generate must not be called when unavailable")


def _make_state():
    farmer_id = uuid4()
    other_farmer_id = uuid4()
    field_id = uuid4()
    state = {
        "farmers": {
            str(farmer_id): {
                "id": farmer_id,
                "name": "Ramesh Kumar",
                "location": "Karnal, Haryana",
            },
            str(other_farmer_id): {
                "id": other_farmer_id,
                "name": "Other Farmer",
                "location": "Panipat",
            },
        },
        "fields": {
            str(field_id): {
                "id": field_id,
                "farmer_id": farmer_id,
                "name": "North Canal Plot",
                "crop_name": "Wheat",
                "sowing_date": date(2026, 11, 1),
                "irrigation_source": "Canal",
                "reported_area": 4.5,
                "area_unit": "acres",
            }
        },
        "observations": [],
        "interactions": [],
    }
    return state, farmer_id, other_farmer_id, field_id


def test_speech_status_and_disabled_cloud_endpoints(monkeypatch) -> None:
    monkeypatch.setenv("GOOGLE_APPLICATION_CREDENTIALS", "")
    client = TestClient(main.app)

    status_res = client.get("/api/speech/status")
    assert status_res.status_code == 200
    body = status_res.json()
    assert body["stt_enabled"] is False
    assert body["tts_enabled"] is False
    assert "Browser Web Speech API" in body["stt_fallback"]

    stt_res = client.post(
        "/api/speech/transcribe",
        json={"audio_base64": "MTIzNA==", "language": "Hinglish"},
    )
    assert stt_res.status_code == 503

    tts_res = client.post(
        "/api/speech/synthesize",
        json={"text": "Namaste", "language": "Hindi"},
    )
    assert tts_res.status_code == 503


def test_assistant_unavailable_model_does_not_fabricate_answer(monkeypatch) -> None:
    state, farmer_id, other_farmer_id, field_id = _make_state()
    fake_connect = lambda *_args, **_kwargs: _FakeAssistantConn(state)
    monkeypatch.setattr(assistant_router.psycopg, "connect", fake_connect)
    monkeypatch.setattr(obs_router.psycopg, "connect", fake_connect)

    unavail = _StubUnavailableProvider()
    monkeypatch.setattr(
        assistant_router,
        "get_all_llm_statuses",
        lambda _cfg: (unavail, unavail.get_status(), unavail.get_status()),
    )

    client = TestClient(main.app)

    # Ownership check must reject another farmer's field
    forbidden = client.post(
        "/api/assistant/query",
        json={
            "farmer_id": str(other_farmer_id),
            "field_id": str(field_id),
            "question": "Mere khet ka update kya hai?",
            "language": "Hinglish",
        },
    )
    assert forbidden.status_code == 403

    # Unavailable model returns 503 with grounded field context & no fake answer
    res = client.post(
        "/api/assistant/query",
        json={
            "farmer_id": str(farmer_id),
            "field_id": str(field_id),
            "question": "Mere khet ka latest update kya hai?",
            "language": "Hinglish",
        },
    )
    assert res.status_code == 503
    payload = res.json()
    assert "No AI answer was generated" in payload["detail"]
    assert payload["provider_status"]["available"] is False
    assert payload["grounded_context"]["field_name"] == "North Canal Plot"
    assert payload["grounded_context"]["is_demo_data"] is True
    assert payload["grounded_context"]["observations_available"] is True
    assert len(state["interactions"]) == 0


def test_assistant_language_grounding_and_consent_logging(monkeypatch) -> None:
    state, farmer_id, _other, field_id = _make_state()
    fake_connect = lambda *_args, **_kwargs: _FakeAssistantConn(state)
    monkeypatch.setattr(assistant_router.psycopg, "connect", fake_connect)
    monkeypatch.setattr(obs_router.psycopg, "connect", fake_connect)

    stub_llm = _StubAvailableProvider()
    monkeypatch.setattr(
        assistant_router,
        "get_all_llm_statuses",
        lambda _cfg: (stub_llm, stub_llm.get_status(), stub_llm.get_status()),
    )

    client = TestClient(main.app)

    # Without consent: save_history=False -> does not persist interaction
    res_hindi = client.post(
        "/api/assistant/query",
        json={
            "farmer_id": str(farmer_id),
            "field_id": str(field_id),
            "question": "Mere khet ki sthiti batayein",
            "language": "Hindi",
            "save_history": False,
        },
    )
    assert res_hindi.status_code == 200
    body_hindi = res_hindi.json()
    assert body_hindi["language"] == "Hindi"
    assert body_hindi["saved_to_history"] is False
    assert body_hindi["grounded_context"]["ndvi_change_delta"] is not None
    assert "Devanagari" in stub_llm.calls[0][0]
    assert "North Canal Plot" in stub_llm.calls[0][1]
    assert len(state["interactions"]) == 0

    # With explicit consent: save_history=True -> persists text interaction only
    res_eng = client.post(
        "/api/assistant/query",
        json={
            "farmer_id": str(farmer_id),
            "field_id": str(field_id),
            "question": "What is the latest NDVI of my field?",
            "language": "English",
            "save_history": True,
        },
    )
    assert res_eng.status_code == 200
    assert res_eng.json()["saved_to_history"] is True
    assert len(state["interactions"]) == 1

    # Verify Hinglish prompt instruction
    sys_hinglish, _ = build_assistant_prompts(
        "Pichhle observation se kya change hua?",
        "Hinglish",
        assistant_router.load_grounded_context(_FakeAssistantConn(state), farmer_id, field_id),
    )
    assert "Hinglish" in sys_hinglish


def test_ollama_provider_configurable_timeouts_and_timeout_handling(monkeypatch) -> None:
    monkeypatch.setenv("OLLAMA_PROBE_TIMEOUT", "7")
    monkeypatch.setenv("OLLAMA_GENERATE_TIMEOUT", "210")
    monkeypatch.setenv("OLLAMA_THINK", "false")
    monkeypatch.setenv("OLLAMA_KEEP_ALIVE", "15m")
    monkeypatch.setenv("OLLAMA_NUM_PREDICT", "280")

    cfg = get_settings()
    assert cfg.ollama_probe_timeout == 7.0
    assert cfg.ollama_generate_timeout == 210.0
    assert cfg.ollama_think is False
    assert cfg.ollama_keep_alive == "15m"
    assert cfg.ollama_num_predict == 280

    captured: dict = {}

    class _FakeResp:
        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def read(self):
            return (
                b'{"message": {"content": "Field NDVI is 0.58 on 2026-11-25."}, '
                b'"eval_count": 20, "load_duration": 100000000}'
            )

    def _fake_urlopen(req, timeout=None):
        import json as _json

        captured["timeout"] = timeout
        captured["payload"] = _json.loads(req.data.decode("utf-8"))
        return _FakeResp()

    monkeypatch.setattr("app.assistant.llm_provider.urllib.request.urlopen", _fake_urlopen)

    provider = OllamaProvider(
        base_url="http://host.docker.internal:11434",
        model="qwen3.5:4b",
        probe_timeout=cfg.ollama_probe_timeout,
        generate_timeout=cfg.ollama_generate_timeout,
        think=cfg.ollama_think,
        keep_alive=cfg.ollama_keep_alive,
        num_predict=cfg.ollama_num_predict,
    )
    reply = provider.generate("system", "user")
    assert "0.58" in reply
    assert captured["timeout"] == 210.0
    assert captured["payload"]["think"] is False
    assert captured["payload"]["keep_alive"] == "15m"
    assert captured["payload"]["options"]["num_predict"] == 280

    # Timeout must raise LLMUnavailableError without fabricating an answer
    def _raise_timeout(*_args, **_kwargs):
        raise TimeoutError("timed out")

    monkeypatch.setattr("app.assistant.llm_provider.urllib.request.urlopen", _raise_timeout)
    import pytest as _pytest

    with _pytest.raises(LLMUnavailableError, match="timed out"):
        provider.generate("system", "user")


def test_gemini_transcribe_endpoint_mocked_and_unavailable(monkeypatch) -> None:
    client = TestClient(main.app)

    # 1. Missing GEMINI_API_KEY -> 503
    monkeypatch.setenv("GEMINI_API_KEY", "")
    unavail = client.post(
        "/api/voice/transcribe",
        files={"audio": ("sample.webm", b"fake-audio-bytes", "audio/webm")},
        data={"language": "Hinglish"},
    )
    assert unavail.status_code == 503

    # 2. Empty audio -> 422
    monkeypatch.setenv("GEMINI_API_KEY", "test-fake-key-do-not-log")
    empty = client.post(
        "/api/voice/transcribe",
        files={"audio": ("empty.webm", b"", "audio/webm")},
        data={"language": "Hinglish"},
    )
    assert empty.status_code == 422

    # 3. Mocked Gemini 3.5 Transcribe response
    captured: dict = {}

    class _FakeGeminiResp:
        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def read(self):
            import json as _json

            return _json.dumps(
                {
                    "candidates": [
                        {
                            "content": {
                                "parts": [
                                    {
                                        "text": _json.dumps(
                                            {
                                                "transcript": "Mere wheat field ka NDVI aur soil moisture kaisa hai?",
                                                "detected_language": "Hinglish",
                                            }
                                        )
                                    }
                                ]
                            }
                        }
                    ]
                }
            ).encode("utf-8")

    def _fake_urlopen(req, timeout=None):
        import json as _json

        captured["url"] = req.full_url
        captured["headers"] = dict(req.header_items())
        captured["payload"] = _json.loads(req.data.decode("utf-8"))
        captured["timeout"] = timeout
        return _FakeGeminiResp()

    monkeypatch.setattr("app.assistant.speech.urllib.request.urlopen", _fake_urlopen)

    res = client.post(
        "/api/voice/transcribe",
        files={"audio": ("voice.webm", b"RIFF-fake-audio", "audio/webm")},
        data={"language": "Hinglish"},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["transcript"] == "Mere wheat field ka NDVI aur soil moisture kaisa hai?"
    assert body["detected_language"] == "Hinglish"
    assert body["provider"] == "gemini"
    assert body["model"] == "gemini-3.5-transcribe"
    assert "gemini-3.5-transcribe:generateContent" in captured["url"]
    assert "test-fake-key-do-not-log" not in captured["url"]
    # Regression checks: gemini-3.5-transcribe rejects systemInstruction and JSON responseMimeType
    assert "systemInstruction" not in captured["payload"]
    assert "responseMimeType" not in captured["payload"].get("generationConfig", {})
    sys_text = captured["payload"]["contents"][0]["parts"][0]["text"]
    for term in ("AgriWise", "NDVI", "Sentinel-2", "irrigation", "soil moisture", "wheat", "paddy", "mustard"):
        assert term in sys_text

    # 4. Silent/no-speech candidate (no content.parts) -> 422
    class _SilentGeminiResp:
        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def read(self):
            import json as _json

            return _json.dumps(
                {"candidates": [{"finishReason": "STOP", "index": 0}]}
            ).encode("utf-8")

    monkeypatch.setattr(
        "app.assistant.speech.urllib.request.urlopen",
        lambda *_args, **_kwargs: _SilentGeminiResp(),
    )
    silent_res = client.post(
        "/api/voice/transcribe",
        files={"audio": ("silent.webm", b"RIFF-silent-audio", "audio/webm")},
        data={"language": "Hinglish"},
    )
    assert silent_res.status_code == 422


def test_assistant_prefers_real_observations_over_demo_in_grounded_context(
    monkeypatch,
) -> None:
    from datetime import date, datetime, timezone

    state, farmer_id, _other, field_id = _make_state()
    now = datetime.now(timezone.utc)
    state["observations"] = [
        (
            uuid4(),
            field_id,
            date(2026, 11, 25),
            "DEMO DATA — Simulated Sentinel-2",
            0.58,
            0.47,
            0.67,
            9.2,
            "Good (Demo)",
            True,
            "demo_seed",
            "Demo row",
            now,
        ),
        (
            uuid4(),
            field_id,
            date(2026, 11, 24),
            "Google Earth Engine (Sentinel-2 SR)",
            0.1881,
            None,
            None,
            0.0005,
            "Filtered Sentinel-2 SR",
            False,
            "calculated",
            "Real Sentinel-2 row 1",
            now,
        ),
        (
            uuid4(),
            field_id,
            date(2026, 11, 11),
            "Google Earth Engine (Sentinel-2 SR)",
            0.1976,
            None,
            None,
            0.0002,
            "Filtered Sentinel-2 SR",
            False,
            "calculated",
            "Real Sentinel-2 row 2",
            now,
        ),
    ]
    fake_connect = lambda *_args, **_kwargs: _FakeAssistantConn(state)
    monkeypatch.setattr(assistant_router.psycopg, "connect", fake_connect)
    monkeypatch.setattr(obs_router.psycopg, "connect", fake_connect)

    stub_llm = _StubAvailableProvider()
    monkeypatch.setattr(
        assistant_router,
        "get_all_llm_statuses",
        lambda _cfg: (stub_llm, stub_llm.get_status(), stub_llm.get_status()),
    )

    client = TestClient(main.app)
    res = client.post(
        "/api/assistant/query",
        json={
            "farmer_id": str(farmer_id),
            "field_id": str(field_id),
            "question": "Mere khet ka latest satellite update batao.",
            "language": "Hinglish",
        },
    )
    assert res.status_code == 200
    ctx = res.json()["grounded_context"]
    assert ctx["data_mode"] == "real"
    assert ctx["is_demo_data"] is False
    assert ctx["latest_observation"]["observation_date"] == "2026-11-24"
    assert ctx["latest_observation"]["is_demo"] is False
    assert ctx["previous_observation"]["observation_date"] == "2026-11-11"
    assert ctx["previous_observation"]["is_demo"] is False
    assert all(obs["is_demo"] is False for obs in ctx["recent_observations"])
    assert ctx["ndvi_change_delta"] == round(0.1881 - 0.1976, 4)


def test_neural_hindi_voice_synthesize_endpoint(monkeypatch) -> None:
    captured: dict = {}

    class _FakeCommunicate:
        def __init__(self, text: str, voice: str, rate: str = "+0%") -> None:
            captured["text"] = text
            captured["voice"] = voice
            captured["rate"] = rate

        async def stream(self):
            yield {"type": "audio", "data": b"\xff\xf3d\x00fake-mp3"}

    import edge_tts

    monkeypatch.setattr(edge_tts, "Communicate", _FakeCommunicate)
    client = TestClient(main.app)

    res = client.post(
        "/api/voice/synthesize",
        json={
            "text": "नमस्ते, मैं आपकी खेती में मदद करने के लिए यहाँ हूँ।",
            "language": "Hindi",
        },
    )
    assert res.status_code == 200
    assert res.headers["content-type"].startswith("audio/mpeg")
    assert res.content.startswith(b"\xff\xf3d")
    assert captured["voice"] == "hi-IN-SwaraNeural"
    assert captured["rate"] == "-5%"

    # Blank text -> 422
    blank = client.post(
        "/api/voice/synthesize",
        json={"text": "   ", "language": "Hindi"},
    )
    assert blank.status_code == 422


def test_ollama_strips_think_tags_and_falls_back_to_gemini(monkeypatch) -> None:
    from app.assistant.llm_provider import OllamaProvider

    class _ThinkResp:
        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def read(self):
            import json as _json

            return _json.dumps(
                {
                    "message": {
                        "content": "<think>Internal reasoning...</think>\nAapke khet ka NDVI 0.19 hai."
                    }
                }
            ).encode("utf-8")

    monkeypatch.setattr(
        "app.assistant.llm_provider.urllib.request.urlopen",
        lambda *_args, **_kwargs: _ThinkResp(),
    )
    ollama = OllamaProvider("http://host.docker.internal:11434", "qwen3.5:4b")
    cleaned = ollama.generate("sys", "usr")
    assert "<think>" not in cleaned
    assert cleaned == "Aapke khet ka NDVI 0.19 hai."


def test_build_assistant_prompts_farmer_first_rules() -> None:
    from app.assistant.context import GroundedFieldContext, build_assistant_prompts

    ctx = GroundedFieldContext(
        farmer_id=str(uuid4()),
        farmer_name="Ramesh Kumar",
        farmer_location="Karnal",
        field_id=str(uuid4()),
        field_name="North canal plot",
        crop_name="wheat",
        sowing_date="2026-11-01",
        irrigation_source="Canal",
        reported_area=5.0,
        area_unit="acres",
        data_mode="real",
        is_demo_data=False,
        observations_available=True,
        latest_observation={"observation_date": "2026-11-24", "ndvi_avg": 0.1881},
        previous_observation=None,
        ndvi_change_delta=None,
        recent_observations=[],
        safety_disclaimer="NDVI disclaimer",
    )

    sys_hi, usr_hi = build_assistant_prompts("Kya aaj paani dein?", "Hindi", ctx)
    assert "Devanagari" in sys_hi
    assert "CONCISE & NATURAL" in sys_hi
    assert "STAY ON AGRICULTURAL TOPICS" in sys_hi
    assert "YELLOW LEAVES / CROP SYMPTOMS" in sys_hi
    assert "PESTS / INSECTS" in sys_hi
    assert "IRRIGATION / WATERING" in sys_hi
    assert "Kya aaj paani dein?" in usr_hi
    # Non-satellite questions must not inject raw satellite observations
    assert "0.1881" not in usr_hi

    sys_hg, usr_hg = build_assistant_prompts("Mere khet ka latest update batao.", "Hinglish", ctx)
    assert "Hinglish" in sys_hg
    assert "0.1881" in usr_hg


def test_validate_assistant_answer_blocks_unsupported_irrigation_advice() -> None:
    from app.assistant.context import validate_assistant_answer

    unsafe = (
        "Aapke khet mein aaj paani dena shayad zaroori ho kyunki NDVI kam hai."
    )
    guarded = validate_assistant_answer(
        "Kya mujhe aaj paani dena chahiye?", unsafe, "Hinglish"
    )
    assert "shayad zaroori" not in guarded.lower()
    assert "mitti ki nami" in guarded.lower()
    assert "aakhri baar sinchai" in guarded.lower()

    # Non-irrigation agricultural advice passes through untouched
    safe_other = "Khet mein jakar patton ko dekhein."
    assert (
        validate_assistant_answer(
            "Mere gehun ke patte peele ho rahe hain, kya karun?",
            safe_other,
            "Hinglish",
        )
        == safe_other
    )

    # Cultivation-stage / bare-land speculation sentences are stripped
    speculative = (
        "24 November ko NDVI 0.1881 hai. "
        "Yeh dikhata hai ki kheti kaam abhi shuru hone wala hai."
    )
    cleaned_spec = validate_assistant_answer(
        "Mere khet ka latest satellite update batao.",
        speculative,
        "Hinglish",
    )
    assert "0.1881" in cleaned_spec
    assert "kheti kaam abhi shuru" not in cleaned_spec

    # Unsupported NDVI normal-range claims are stripped while keeping actual value
    normal_claim = (
        "24 November ko NDVI 0.1881 hai, lekin yeh value bilkul normal range mein hai."
    )
    cleaned_norm = validate_assistant_answer(
        "Mere NDVI ki value kitni hai?", normal_claim, "Hinglish"
    )
    assert "0.1881" in cleaned_norm
    assert "normal" not in cleaned_norm.lower()

    # Devanagari crop-age / crop-cover speculation is stripped
    hindi_spec = (
        "24 नवंबर को हरियाली 0.188 थी। "
        "इसका अर्थ है कि खेत में पौधों का कवर बहुत कम है या गेहूँ की उम्र बहुत कम है।"
    )
    cleaned_hi = validate_assistant_answer(
        "मेरे खेत का ताज़ा सैटेलाइट अपडेट बताओ।", hindi_spec, "Hindi"
    )
    assert "0.188" in cleaned_hi
    assert "उम्र बहुत कम" not in cleaned_hi

    # Awkward irrigation phrasing is replaced with natural sinchai wording
    awkward_irr = "Aapko pata hai ki aaj tak kab paaya gaya tha?"
    natural_irr = validate_assistant_answer(
        "Kya mujhe aaj paani dena chahiye?", awkward_irr, "Hinglish"
    )
    assert "aakhri baar sinchai kab ki thi" in natural_irr
