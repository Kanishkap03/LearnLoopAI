"""Real Gemini AI Tutor service using the official google-genai SDK.

Security:
- Loads GEMINI_API_KEY and GEMINI_MODEL strictly from backend environment variables.
- Never exposes API keys or raw sensitive tracebacks to frontend clients.
- Returns explicit status metadata (real vs simulated) and safe user-facing errors.
"""

import asyncio
import logging
import os
import re
from typing import Dict, List, Optional, Tuple

from ..schemas.session import TutorChatRequest, TutorChatResponse
from .memory_service import memory_service

logger = logging.getLogger("learnloop.ai_tutor")

try:
    from google import genai
    from google.genai import types as genai_types
    from google.genai import errors as genai_errors
    _GENAI_AVAILABLE = True
except ImportError:
    genai = None
    genai_types = None
    genai_errors = None
    _GENAI_AVAILABLE = False


def _extract_code_block(text: str) -> Tuple[str, Optional[str]]:
    """Split the first fenced code block out so the React UI renders it cleanly."""
    match = re.search(r"```(?:[a-zA-Z0-9_+-]+)?\n([\s\S]*?)```", text)
    if not match:
        return text.strip(), None
    code = match.group(1).strip()
    cleaned = (text[: match.start()] + text[match.end() :]).strip()
    return cleaned, code


class TutorServiceError(RuntimeError):
    """Safe, user-facing tutor error that preserves an appropriate HTTP status code."""

    def __init__(self, message: str, status_code: int = 502, reason_code: str = "gemini_error") -> None:
        super().__init__(message)
        self.status_code = status_code
        self.reason_code = reason_code


def _extract_upstream_status(exc: Exception) -> Optional[int]:
    """Read HTTP status code from google-genai APIError objects if present."""
    for attr in ("code", "status_code"):
        val = getattr(exc, attr, None)
        if isinstance(val, int) and 400 <= val <= 599:
            return val
    return None


def _classify_gemini_error(exc: Exception) -> Tuple[str, str, int]:
    """Return (safe_user_message, internal_reason_code, http_status) without leaking secrets."""
    msg = str(exc)
    lower = msg.lower()
    upstream_status = _extract_upstream_status(exc)

    if (
        upstream_status == 503
        or "503" in lower
        or "service unavailable" in lower
        or "temporarily unavailable" in lower
        or "overloaded" in lower
        or "high demand" in lower
        or '"status": "unavailable"' in lower
        or "'status': 'unavailable'" in lower
    ):
        return (
            "Gemini AI is temporarily unavailable right now (service overloaded). Please wait a moment and click Retry.",
            "service_unavailable",
            503,
        )
    if (
        upstream_status in (401, 403)
        or "api_key_invalid" in lower
        or "api key not valid" in lower
        or "invalid api key" in lower
        or "401" in lower
        or "unauthenticated" in lower
    ):
        return (
            "The server's Gemini API key appears invalid or unauthorized. Please verify GEMINI_API_KEY in backend/.env.",
            "invalid_api_key",
            502,
        )
    if (
        upstream_status == 429
        or "resource_exhausted" in lower
        or "quota" in lower
        or "429" in lower
        or "rate limit" in lower
    ):
        return (
            "Gemini API rate limit or quota reached. Please wait a moment and try again.",
            "rate_limit_or_quota",
            429,
        )
    if upstream_status == 404 or "not found" in lower or "404" in lower:
        return (
            "The configured Gemini model was not found or is unavailable for this API key.",
            "model_not_found",
            502,
        )
    if (
        upstream_status == 504
        or isinstance(exc, (TimeoutError, asyncio.TimeoutError))
        or "timeout" in lower
        or "timed out" in lower
    ):
        return (
            "Gemini API timed out before completing the response. Please try again.",
            "timeout",
            504,
        )
    if "connection" in lower or "network" in lower or "dns" in lower:
        return (
            "Could not reach Gemini API due to a network issue. Please try again shortly.",
            "network_error",
            502,
        )
    return (
        "The AI Tutor encountered a temporary backend issue while contacting Gemini.",
        f"gemini_error:{type(exc).__name__}",
        502,
    )


DEFAULT_GEMINI_TIMEOUT_SECONDS = 40.0
MIN_GEMINI_TIMEOUT_SECONDS = 5.0
MAX_GEMINI_TIMEOUT_SECONDS = 120.0

_TOPIC_STOP_WORDS = {
    "the", "and", "for", "with", "from", "into", "about", "basics", "intro",
    "introduction", "overview", "guide", "chapter", "fundamentals", "concept",
    "concepts", "programming", "python", "study", "notes", "topic",
}

_ANAPHORIC_FOLLOWUP_RE = re.compile(r"\b(it|this|that|these|those|above|same)\b", re.IGNORECASE)
_MATERIAL_REF_RE = re.compile(r"\b(uploaded|document|pdf|docx|pptx|notes?|slides?|chapter|material|file|excerpt|here)\b", re.IGNORECASE)


def _get_timeout_seconds() -> float:
    """Read GEMINI_TIMEOUT_SECONDS safely from env, defaulting to 40.0s."""
    raw = os.getenv("GEMINI_TIMEOUT_SECONDS", "").strip()
    if not raw:
        return DEFAULT_GEMINI_TIMEOUT_SECONDS
    try:
        value = float(raw)
    except ValueError:
        logger.warning(
            "Invalid GEMINI_TIMEOUT_SECONDS=%r; falling back to %.1fs.",
            raw,
            DEFAULT_GEMINI_TIMEOUT_SECONDS,
        )
        return DEFAULT_GEMINI_TIMEOUT_SECONDS
    if value < MIN_GEMINI_TIMEOUT_SECONDS or value > MAX_GEMINI_TIMEOUT_SECONDS:
        clamped = max(MIN_GEMINI_TIMEOUT_SECONDS, min(MAX_GEMINI_TIMEOUT_SECONDS, value))
        logger.warning(
            "GEMINI_TIMEOUT_SECONDS=%.1f outside [%.1f, %.1f]; clamping to %.1fs.",
            value,
            MIN_GEMINI_TIMEOUT_SECONDS,
            MAX_GEMINI_TIMEOUT_SECONDS,
            clamped,
        )
        return clamped
    return value


def _topic_terms(topic: str) -> set:
    """Extract normalized word tokens and simple singular/plural stems for a topic."""
    tokens = {
        tok
        for tok in re.findall(r"[a-z0-9]+", (topic or "").lower())
        if len(tok) >= 3 and tok not in _TOPIC_STOP_WORDS
    }
    expanded = set(tokens)
    for tok in tokens:
        if len(tok) >= 4 and tok.endswith("s") and not tok.endswith("ss"):
            expanded.add(tok[:-1])
        elif len(tok) >= 4:
            expanded.add(tok + "s")
    return expanded


def _has_term_overlap(text: str, terms: set) -> bool:
    if not text or not terms:
        return False
    words = set(re.findall(r"[a-z0-9]+", text.lower()))
    return bool(words & terms)


def _is_related_to_topic(request: TutorChatRequest) -> bool:
    """Return True only when the message or active follow-up context overlaps request.topic."""
    terms = _topic_terms(request.topic)
    if not terms:
        return False

    # 1. Direct overlap with the student's current question
    if _has_term_overlap(request.message, terms):
        return True

    # 2. Overlap via uploaded material excerpts ONLY when the student actually references the material
    if (
        request.material_context
        and _MATERIAL_REF_RE.search(request.message)
        and any(_has_term_overlap(exc, terms) for exc in request.material_context)
    ):
        return True

    # 3. Genuine anaphoric follow-up ("that", "it", "this") linked to the immediately preceding turn
    is_comparison = any(p in request.message.lower() for p in ("difference between", "compare", "vs "))
    if not is_comparison and _ANAPHORIC_FOLLOWUP_RE.search(request.message) and request.conversation_history:
        recent_text = " ".join(turn.text for turn in request.conversation_history[-2:])
        if _has_term_overlap(recent_text, terms):
            return True

    return False


def _derive_learning_observation(request: TutorChatRequest, memory_lines: List[str]) -> Optional[str]:
    """Extract a meaningful learning observation ONLY when supported by actual student input.

    Avoids associating unrelated questions with the previously active topic and avoids
    saving every casual chat message as a permanent weakness.
    """
    q_lower = request.message.lower()
    snippet = request.message.strip()[:100]
    related_to_topic = _is_related_to_topic(request)

    if any(p in q_lower for p in ("making mistake", "confused", "don't understand", "dont understand", "struggl", "keep getting wrong", "why does it error")):
        if related_to_topic:
            return f"Student asked for help understanding difficulty in {request.topic}: \"{snippet}\""
        return f"Student asked for help understanding a concept: \"{snippet}\""

    if any(p in q_lower for p in ("difference between", "compare", "vs ")):
        if related_to_topic:
            return f"Student requested a conceptual comparison related to {request.topic}."
        return "Student requested a conceptual comparison."

    return None


class AITutorService:
    """Orchestrates memory retrieval, prompt construction, and official google-genai calls."""

    def __init__(self) -> None:
        self._client = None
        self._client_key_fingerprint = None

    def _get_config(self) -> Tuple[str, str, str]:
        provider = os.getenv("LLM_PROVIDER", "gemini").strip().lower()
        api_key = os.getenv("GEMINI_API_KEY", "").strip()
        model = os.getenv("GEMINI_MODEL", "gemini-3.1-flash-lite").strip() or "gemini-3.1-flash-lite"
        return provider, api_key, model

    def get_status(self) -> Dict[str, object]:
        provider, api_key, model = self._get_config()
        configured = bool(api_key)
        real_ready = configured and _GENAI_AVAILABLE and provider != "simulated"
        return {
            "provider": "gemini" if real_ready else "simulated",
            "gemini_configured": configured,
            "sdk_installed": _GENAI_AVAILABLE,
            "model": model if configured else None,
            "timeout_seconds": _get_timeout_seconds(),
            "mode": "real" if real_ready else "simulated",
        }

    def _get_client(self, api_key: str):
        # Fingerprint avoids storing/logging the raw secret
        fingerprint = f"{len(api_key)}:{api_key[-4:]}" if len(api_key) >= 4 else "short"
        if self._client is None or self._client_key_fingerprint != fingerprint:
            self._client = genai.Client(api_key=api_key)
            self._client_key_fingerprint = fingerprint
        return self._client

    def build_system_prompt(
        self,
        request: TutorChatRequest,
        memory_lines: List[str],
    ) -> str:
        joined_memories = "\n".join(f"- {line}" for line in memory_lines) or "- None recorded"
        weak_block = "\n".join(f"- {w}" for w in request.weak_memories) or "- None recorded"
        mastered_block = ", ".join(request.mastered_topics) or "None yet"
        material_block = (
            "\n".join(f"- {excerpt}" for excerpt in request.material_context[:6])
            or "- No uploaded study material excerpt matched this question."
        )
        pref_style = request.preferences.get("explanation_style", "Simple explanations")
        pref_examples = request.preferences.get("example_preference", "Step-by-step examples")

        return (
            "You are LearnLoop AI, a sharp, warm, personalized study tutor with long-term learning memory.\n"
            f"Active workspace context: {request.subject} — {request.topic}\n"
            f"Student learning preferences: {pref_style}, {pref_examples}.\n\n"
            "Instructions:\n"
            "1. Directly answer the student's EXACT question with clear, step-by-step explanations. Never give a generic off-topic template.\n"
            "2. Use the conversation history naturally to handle follow-up questions.\n"
            "3. Adapt depth using the student's weak areas and recurring mistakes; do NOT re-teach basics of topics already mastered unless asked.\n"
            "4. When uploaded study material excerpts are supplied and relevant, ground your answer in them and cite the file/chapter name. "
            "If the student asks specifically about their uploaded document and the excerpts do NOT contain the answer, clearly state that the uploaded material does not mention it — never invent unsupported claims.\n"
            "5. Include a fenced code block (```python ... ```) ONLY when the question actually involves programming.\n"
            "6. Finish with one short, relevant follow-up question or suggested practice step.\n\n"
            f"Retrieved long-term memories:\n{joined_memories}\n\n"
            f"Active weak areas / recurring mistakes:\n{weak_block}\n\n"
            f"Already mastered topics: {mastered_block}\n\n"
            f"Uploaded study material excerpts:\n{material_block}\n"
        )

    def _call_gemini_sync(
        self,
        api_key: str,
        model: str,
        system_prompt: str,
        request: TutorChatRequest,
    ) -> str:
        client = self._get_client(api_key)
        contents = []
        for turn in request.conversation_history[-12:]:
            role = "user" if turn.role == "user" else "model"
            contents.append(
                genai_types.Content(
                    role=role,
                    parts=[genai_types.Part.from_text(text=turn.text)],
                )
            )
        contents.append(
            genai_types.Content(
                role="user",
                parts=[genai_types.Part.from_text(text=request.message)],
            )
        )

        config = genai_types.GenerateContentConfig(
            system_instruction=system_prompt,
            temperature=0.65,
            max_output_tokens=900,
        )
        response = client.models.generate_content(
            model=model,
            contents=contents,
            config=config,
        )
        text = getattr(response, "text", None) or ""
        if not text.strip():
            raise ValueError("Gemini returned an empty text response.")
        return text.strip()

    async def generate_reply(self, request: TutorChatRequest) -> TutorChatResponse:
        retrieved = memory_service.retrieve_for_topic(request.student_id, request.topic)
        memory_lines = [f"{m.label}: {m.value}" for m in retrieved]
        system_prompt = self.build_system_prompt(request, memory_lines)
        observation = _derive_learning_observation(request, memory_lines)

        provider, api_key, model = self._get_config()

        if provider == "simulated":
            return TutorChatResponse(
                reply=(
                    "Backend LLM_PROVIDER is set to 'simulated'. "
                    "Switch LLM_PROVIDER=gemini and set GEMINI_API_KEY in backend/.env for real Gemini responses."
                ),
                code_example=None,
                retrieved_memories=memory_lines,
                simulated=True,
                provider="simulated",
                model=None,
                fallback_reason="provider_set_to_simulated",
                learning_observation=observation,
            )

        if not _GENAI_AVAILABLE:
            logger.error("google-genai SDK is not installed in backend environment.")
            return TutorChatResponse(
                reply="The Gemini Python SDK (google-genai) is not installed on the backend server.",
                code_example=None,
                retrieved_memories=memory_lines,
                simulated=True,
                provider="error",
                model=None,
                fallback_reason="sdk_not_installed",
            )

        if not api_key:
            logger.warning("GEMINI_API_KEY is missing from backend environment.")
            return TutorChatResponse(
                reply="GEMINI_API_KEY is not configured in backend/.env.",
                code_example=None,
                retrieved_memories=memory_lines,
                simulated=True,
                provider="error",
                model=None,
                fallback_reason="missing_api_key",
            )

        timeout_seconds = _get_timeout_seconds()
        try:
            logger.info(
                "Gemini API request | model=%s | timeout=%.1fs | topic=%s | history_turns=%d | material_excerpts=%d | weak_memories=%d",
                model,
                timeout_seconds,
                request.topic,
                len(request.conversation_history),
                len(request.material_context),
                len(request.weak_memories),
            )
            raw_text = await asyncio.wait_for(
                asyncio.to_thread(
                    self._call_gemini_sync,
                    api_key,
                    model,
                    system_prompt,
                    request,
                ),
                timeout=timeout_seconds,
            )
            reply_text, code_example = _extract_code_block(raw_text)
            logger.info(
                "Gemini API response OK | model=%s | reply_chars=%d | has_code=%s",
                model,
                len(reply_text),
                bool(code_example),
            )
            return TutorChatResponse(
                reply=reply_text,
                code_example=code_example,
                retrieved_memories=memory_lines + (
                    [f"Weak memories injected: {len(request.weak_memories)}"] if request.weak_memories else []
                ) + (
                    [f"Uploaded excerpts cited: {len(request.material_context)}"] if request.material_context else []
                ),
                simulated=False,
                provider="gemini",
                model=model,
                fallback_reason=None,
                learning_observation=observation,
            )
        except Exception as exc:
            safe_msg, reason_code, http_status = _classify_gemini_error(exc)
            logger.error(
                "Gemini API call failed | code=%s | http_status=%d | type=%s",
                reason_code,
                http_status,
                type(exc).__name__,
            )
            raise TutorServiceError(
                safe_msg,
                status_code=http_status,
                reason_code=reason_code,
            ) from exc


ai_tutor_service = AITutorService()
