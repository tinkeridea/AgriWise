"""Provider-agnostic LLM orchestration for Ollama (primary) and Gemini (optional)."""

import json
import logging
import re
import time
import urllib.error
import urllib.request
from abc import ABC, abstractmethod
from dataclasses import dataclass

from app.config import Settings, get_settings

logger = logging.getLogger("agriwise.llm")


class LLMUnavailableError(RuntimeError):
    """Raised when the configured LLM provider is unreachable or unconfigured."""


@dataclass(frozen=True)
class LLMProviderStatus:
    """Explicit readiness state for an LLM provider."""

    provider: str
    model: str
    available: bool
    configured: bool
    status: str
    reason: str

    def to_dict(self) -> dict[str, object]:
        return {
            "provider": self.provider,
            "model": self.model,
            "available": self.available,
            "configured": self.configured,
            "status": self.status,
            "reason": self.reason,
        }


class LLMProvider(ABC):
    """Abstract interface allowing LLM models/providers to be swapped cleanly."""

    @abstractmethod
    def get_status(self) -> LLMProviderStatus:
        """Inspect provider reachability and model availability."""

    @abstractmethod
    def generate(self, system_prompt: str, user_prompt: str) -> str:
        """Generate a grounded response from the model."""


class OllamaProvider(LLMProvider):
    """Local Ollama provider targeting Qwen 3.5 4B by default."""

    def __init__(
        self,
        base_url: str,
        model: str,
        probe_timeout: float = 5.0,
        generate_timeout: float = 180.0,
        think: bool = False,
        keep_alive: str = "10m",
        num_predict: int = 350,
    ) -> None:
        self.base_url = base_url.rstrip("/")
        self.model = model
        self.probe_timeout = probe_timeout
        self.generate_timeout = generate_timeout
        self.think = think
        self.keep_alive = keep_alive
        self.num_predict = num_predict

    def get_status(self) -> LLMProviderStatus:
        if not self.base_url:
            return LLMProviderStatus(
                provider="ollama",
                model=self.model,
                available=False,
                configured=False,
                status="disabled",
                reason="OLLAMA_BASE_URL is not configured.",
            )

        tags_url = f"{self.base_url}/api/tags"
        try:
            req = urllib.request.Request(tags_url, method="GET")
            with urllib.request.urlopen(req, timeout=self.probe_timeout) as resp:
                data = json.loads(resp.read().decode("utf-8"))
        except (urllib.error.URLError, TimeoutError, OSError, ValueError) as exc:
            logger.warning("Ollama status probe failed (%s): %s", tags_url, exc)
            return LLMProviderStatus(
                provider="ollama",
                model=self.model,
                available=False,
                configured=True,
                status="unavailable",
                reason=(
                    f"Ollama server is not reachable at {self.base_url} ({exc}). "
                    f"Start Ollama and ensure model '{self.model}' is pulled."
                ),
            )

        installed_models = [
            str(item.get("name", ""))
            for item in data.get("models", [])
            if isinstance(item, dict)
        ]
        model_found = any(
            name == self.model or name.split(":")[0] == self.model
            for name in installed_models
        )
        if not model_found:
            return LLMProviderStatus(
                provider="ollama",
                model=self.model,
                available=False,
                configured=True,
                status="model_missing",
                reason=(
                    f"Ollama is running at {self.base_url}, but model '{self.model}' is not installed. "
                    f"Run: ollama pull {self.model}"
                ),
            )

        return LLMProviderStatus(
            provider="ollama",
            model=self.model,
            available=True,
            configured=True,
            status="ready",
            reason=f"Ollama is running with model '{self.model}' installed.",
        )

    def _build_chat_payload(
        self, system_prompt: str, user_prompt: str, include_think: bool = True
    ) -> bytes:
        body: dict[str, object] = {
            "model": self.model,
            "stream": False,
            "keep_alive": self.keep_alive,
            "options": {
                "temperature": 0.2,
                "num_predict": self.num_predict,
            },
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        }
        if include_think:
            body["think"] = self.think
        return json.dumps(body).encode("utf-8")

    def _post_chat(self, payload: bytes) -> dict:
        req = urllib.request.Request(
            f"{self.base_url}/api/chat",
            data=payload,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=self.generate_timeout) as resp:
            return json.loads(resp.read().decode("utf-8"))

    def generate(self, system_prompt: str, user_prompt: str) -> str:
        if not self.base_url:
            raise LLMUnavailableError("OLLAMA_BASE_URL is not configured.")

        start = time.monotonic()
        logger.info(
            "Starting Ollama generation (model=%s, timeout=%.1fs, think=%s)",
            self.model,
            self.generate_timeout,
            self.think,
        )

        payload = self._build_chat_payload(
            system_prompt, user_prompt, include_think=True
        )
        try:
            data = self._post_chat(payload)
        except urllib.error.HTTPError as exc:
            err_body = ""
            try:
                err_body = exc.read().decode("utf-8", errors="replace")
            except Exception:
                pass
            if exc.code == 400 and "think" in err_body.lower():
                logger.info(
                    "Model '%s' does not support 'think' parameter; retrying without it.",
                    self.model,
                )
                try:
                    data = self._post_chat(
                        self._build_chat_payload(
                            system_prompt, user_prompt, include_think=False
                        )
                    )
                except (urllib.error.URLError, TimeoutError, OSError, ValueError) as retry_exc:
                    raise LLMUnavailableError(
                        f"Ollama generation failed: {retry_exc}"
                    ) from retry_exc
            else:
                logger.warning(
                    "Ollama HTTP error %s after %.2fs: %s",
                    exc.code,
                    time.monotonic() - start,
                    err_body or exc.reason,
                )
                raise LLMUnavailableError(
                    f"Ollama HTTP {exc.code}: {err_body or exc.reason}"
                ) from exc
        except (urllib.error.URLError, TimeoutError, OSError, ValueError) as exc:
            elapsed = time.monotonic() - start
            logger.warning(
                "Ollama generation failed after %.2fs (timeout=%.1fs): %s",
                elapsed,
                self.generate_timeout,
                exc,
            )
            raise LLMUnavailableError(
                f"Ollama generation failed after {elapsed:.1f}s: {exc}"
            ) from exc

        elapsed = time.monotonic() - start
        message = data.get("message") or {}
        raw_content = str(message.get("content", ""))
        content = re.sub(
            r"<think>.*?</think>", "", raw_content, flags=re.DOTALL | re.IGNORECASE
        ).strip()
        logger.info(
            "Ollama generation completed in %.2fs (eval_count=%s, load_ms=%.0f)",
            elapsed,
            data.get("eval_count"),
            float(data.get("load_duration", 0)) / 1_000_000.0,
        )
        if not content:
            raise LLMUnavailableError("Ollama returned an empty response.")
        return content


class GeminiProvider(LLMProvider):
    """Optional cloud Gemini provider activated only when GEMINI_API_KEY is configured."""

    def __init__(
        self,
        api_key: str,
        model: str,
        generate_timeout: float = 30.0,
    ) -> None:
        self.api_key = api_key.strip()
        self.model = model
        self.generate_timeout = generate_timeout

    def get_status(self) -> LLMProviderStatus:
        if not self.api_key:
            return LLMProviderStatus(
                provider="gemini",
                model=self.model,
                available=False,
                configured=False,
                status="disabled",
                reason="GEMINI_API_KEY is not configured.",
            )
        return LLMProviderStatus(
            provider="gemini",
            model=self.model,
            available=True,
            configured=True,
            status="configured",
            reason=f"Gemini API key is configured for model '{self.model}'.",
        )

    def generate(self, system_prompt: str, user_prompt: str) -> str:
        status = self.get_status()
        if not status.available:
            raise LLMUnavailableError(status.reason)

        model_id = self.model.removeprefix("models/").strip()
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{model_id}:generateContent"
        )
        payload = json.dumps(
            {
                "systemInstruction": {"parts": [{"text": system_prompt}]},
                "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
                "generationConfig": {"temperature": 0.2},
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
            with urllib.request.urlopen(req, timeout=self.generate_timeout) as resp:
                data = json.loads(resp.read().decode("utf-8"))
        except (urllib.error.URLError, TimeoutError, OSError, ValueError) as exc:
            raise LLMUnavailableError(f"Gemini request failed: {exc}") from exc

        candidates = data.get("candidates") or []
        if not candidates:
            raise LLMUnavailableError("Gemini returned no candidates.")
        parts = (candidates[0].get("content") or {}).get("parts") or []
        text = "".join(str(part.get("text", "")) for part in parts).strip()
        if not text:
            raise LLMUnavailableError("Gemini returned an empty response.")
        return text


def get_all_llm_statuses(
    settings: Settings | None = None,
) -> tuple[LLMProvider, LLMProviderStatus, LLMProviderStatus]:
    """Return active provider along with Ollama and Gemini readiness statuses."""
    cfg = settings or get_settings()
    ollama = OllamaProvider(
        base_url=cfg.ollama_base_url,
        model=cfg.ollama_model,
        probe_timeout=cfg.ollama_probe_timeout,
        generate_timeout=cfg.ollama_generate_timeout,
        think=cfg.ollama_think,
        keep_alive=cfg.ollama_keep_alive,
        num_predict=cfg.ollama_num_predict,
    )
    gemini = GeminiProvider(cfg.gemini_api_key, cfg.gemini_model)

    ollama_status = ollama.get_status()
    gemini_status = gemini.get_status()

    if cfg.llm_provider == "gemini":
        return gemini, ollama_status, gemini_status
    if ollama_status.available:
        return ollama, ollama_status, gemini_status
    if gemini_status.available:
        return gemini, ollama_status, gemini_status
    return ollama, ollama_status, gemini_status
