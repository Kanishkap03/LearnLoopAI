"""Unit tests for Gemini timeout handling and accurate learning observations."""

import asyncio
import os
import sys
import time
import unittest
from pathlib import Path
from unittest.mock import patch

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.schemas.session import ConversationTurn, TutorChatRequest
from app.routes.tutor import tutor_chat
from fastapi import HTTPException
from app.services.ai_service import (
    AITutorService,
    DEFAULT_GEMINI_TIMEOUT_SECONDS,
    TutorServiceError,
    _classify_gemini_error,
    _derive_learning_observation,
    _get_timeout_seconds,
)


class TimeoutConfigTests(unittest.TestCase):
    def test_default_timeout_is_40_seconds(self):
        with patch.dict(os.environ, {}, clear=True):
            self.assertEqual(_get_timeout_seconds(), 40.0)
            self.assertEqual(DEFAULT_GEMINI_TIMEOUT_SECONDS, 40.0)

    def test_custom_timeout_from_env(self):
        with patch.dict(os.environ, {"GEMINI_TIMEOUT_SECONDS": "55"}):
            self.assertEqual(_get_timeout_seconds(), 55.0)

    def test_invalid_timeout_falls_back_to_default(self):
        with patch.dict(os.environ, {"GEMINI_TIMEOUT_SECONDS": "not-a-number"}):
            self.assertEqual(_get_timeout_seconds(), 40.0)

    def test_out_of_bounds_timeout_is_clamped(self):
        with patch.dict(os.environ, {"GEMINI_TIMEOUT_SECONDS": "1"}):
            self.assertEqual(_get_timeout_seconds(), 5.0)
        with patch.dict(os.environ, {"GEMINI_TIMEOUT_SECONDS": "999"}):
            self.assertEqual(_get_timeout_seconds(), 120.0)


class LearningObservationAccuracyTests(unittest.TestCase):
    def test_ram_vs_rom_not_associated_with_arrays(self):
        req = TutorChatRequest(
            topic="Arrays",
            message="What is the difference between RAM and ROM?",
        )
        obs = _derive_learning_observation(req, [])
        self.assertIsNotNone(obs)
        self.assertEqual(obs, "Student requested a conceptual comparison.")
        self.assertNotIn("Arrays", obs)

    def test_unrelated_difficulty_not_associated_with_arrays(self):
        req = TutorChatRequest(
            topic="Arrays",
            message="I don't understand quantum entanglement at all.",
        )
        obs = _derive_learning_observation(req, [])
        self.assertIsNotNone(obs)
        self.assertNotIn("Arrays", obs)
        self.assertIn("understanding a concept", obs)

    def test_genuine_arrays_comparison_is_associated(self):
        req = TutorChatRequest(
            topic="Arrays",
            message="What is the difference between negative indexing and len(arr)-1 in arrays?",
        )
        obs = _derive_learning_observation(req, [])
        self.assertEqual(obs, "Student requested a conceptual comparison related to Arrays.")

    def test_genuine_arrays_difficulty_is_associated(self):
        req = TutorChatRequest(
            topic="Arrays",
            message="I am confused about why my array index starts at 0.",
        )
        obs = _derive_learning_observation(req, [])
        self.assertIsNotNone(obs)
        self.assertIn("difficulty in Arrays", obs)

    def test_followup_difficulty_with_arrays_context_is_associated(self):
        req = TutorChatRequest(
            topic="Arrays",
            message="Why am I still confused about that?",
            conversation_history=[
                ConversationTurn(role="user", text="Explain zero-based indexing in arrays."),
                ConversationTurn(role="assistant", text="In Python arrays, the first item is index 0."),
            ],
        )
        obs = _derive_learning_observation(req, [])
        self.assertIsNotNone(obs)
        self.assertIn("difficulty in Arrays", obs)

    def test_followup_difficulty_with_unrelated_context_stays_neutral(self):
        req = TutorChatRequest(
            topic="Arrays",
            message="Why am I still confused about that?",
            conversation_history=[
                ConversationTurn(role="user", text="What is machine learning?"),
                ConversationTurn(role="assistant", text="Machine learning trains models from data."),
            ],
        )
        obs = _derive_learning_observation(req, [])
        self.assertIsNotNone(obs)
        self.assertNotIn("Arrays", obs)

    def test_material_context_overlap_links_topic(self):
        req = TutorChatRequest(
            topic="Arrays",
            message="Why does it error here?",
            material_context=["[Guide.pdf] Arrays raise IndexError at arr[len(arr)]."],
        )
        obs = _derive_learning_observation(req, [])
        self.assertIsNotNone(obs)
        self.assertIn("difficulty in Arrays", obs)

    def test_casual_question_does_not_create_observation(self):
        req = TutorChatRequest(
            topic="Arrays",
            message="Can you summarize Python lists briefly?",
        )
        self.assertIsNone(_derive_learning_observation(req, []))


class TimeoutAndErrorHandlingTests(unittest.TestCase):
    def test_timeout_raises_safe_error_without_duplicate_requests(self):
        service = AITutorService()
        calls = []

        def slow_gemini(*args, **kwargs):
            calls.append(1)
            time.sleep(0.35)
            return "too late"

        req = TutorChatRequest(topic="Arrays", message="Explain zero-based indexing.")
        with patch.dict(
            os.environ,
            {
                "LLM_PROVIDER": "gemini",
                "GEMINI_API_KEY": "test-placeholder-not-real",
                "GEMINI_MODEL": "gemini-3.1-flash-lite",
            },
        ), patch("app.services.ai_service._get_timeout_seconds", return_value=0.08), patch(
            "app.services.ai_service._GENAI_AVAILABLE", True
        ), patch.object(service, "_call_gemini_sync", side_effect=slow_gemini):
            with self.assertRaises(RuntimeError) as ctx:
                asyncio.run(service.generate_reply(req))

        self.assertEqual(len(calls), 1, "Must not issue duplicate Gemini API requests on timeout.")
        self.assertIn("timed out", str(ctx.exception).lower())
        self.assertNotIn("test-placeholder-not-real", str(ctx.exception))

    def test_api_error_is_surfaced_safely_not_hidden(self):
        service = AITutorService()

        def fail_rate_limit(*args, **kwargs):
            raise Exception("429 RESOURCE_EXHAUSTED quota exceeded secret-token")

        req = TutorChatRequest(topic="Arrays", message="Explain indexing.")
        with patch.dict(
            os.environ,
            {
                "LLM_PROVIDER": "gemini",
                "GEMINI_API_KEY": "test-placeholder-not-real",
                "GEMINI_MODEL": "gemini-3.1-flash-lite",
            },
        ), patch("app.services.ai_service._GENAI_AVAILABLE", True), patch.object(
            service, "_call_gemini_sync", side_effect=fail_rate_limit
        ):
            with self.assertRaises(RuntimeError) as ctx:
                asyncio.run(service.generate_reply(req))

        self.assertIn("rate limit", str(ctx.exception).lower())
        self.assertNotIn("secret-token", str(ctx.exception))

    def test_gemini_preserves_history_memory_materials_and_observation(self):
        service = AITutorService()
        captured = {}

        def fake_gemini(api_key, model, system_prompt, request):
            captured["model"] = model
            captured["prompt"] = system_prompt
            captured["history_len"] = len(request.conversation_history)
            return "RAM holds active data; ROM holds boot firmware."

        req = TutorChatRequest(
            topic="Arrays",
            message="What is the difference between RAM and ROM?",
            conversation_history=[
                ConversationTurn(role="user", text="Hi"),
                ConversationTurn(role="assistant", text="Hello!"),
            ],
            material_context=["[Guide.pdf] Arrays start at index 0."],
            weak_memories=["Arrays: Confusing index 0 with position 1"],
            mastered_topics=["Variables"],
        )
        with patch.dict(
            os.environ,
            {
                "LLM_PROVIDER": "gemini",
                "GEMINI_API_KEY": "test-placeholder-not-real",
                "GEMINI_MODEL": "gemini-3.1-flash-lite",
            },
        ), patch("app.services.ai_service._GENAI_AVAILABLE", True), patch.object(
            service, "_call_gemini_sync", side_effect=fake_gemini
        ):
            res = asyncio.run(service.generate_reply(req))

        self.assertFalse(res.simulated)
        self.assertEqual(res.provider, "gemini")
        self.assertEqual(captured["history_len"], 2)
        self.assertIn("Guide.pdf", captured["prompt"])
        self.assertIn("Confusing index 0", captured["prompt"])
        self.assertIn("Variables", captured["prompt"])
        self.assertEqual(res.learning_observation, "Student requested a conceptual comparison.")
        self.assertNotIn("Arrays", res.learning_observation)


class ErrorClassificationTests(unittest.TestCase):
    def test_503_service_unavailable_classification(self):
        class FakeServerError(Exception):
            code = 503

        msg, reason, status = _classify_gemini_error(
            FakeServerError("503 UNAVAILABLE. This model is experiencing high demand. secret-key-123")
        )
        self.assertEqual(status, 503)
        self.assertEqual(reason, "service_unavailable")
        self.assertIn("temporarily unavailable", msg.lower())
        self.assertNotIn("api key", msg.lower())
        self.assertNotIn("secret-key-123", msg)

    def test_429_rate_limit_classification(self):
        msg, reason, status = _classify_gemini_error(Exception("429 RESOURCE_EXHAUSTED quota exceeded"))
        self.assertEqual(status, 429)
        self.assertEqual(reason, "rate_limit_or_quota")
        self.assertIn("rate limit", msg.lower())

    def test_401_invalid_api_key_classification(self):
        msg, reason, status = _classify_gemini_error(Exception("401 UNAUTHENTICATED: API_KEY_INVALID"))
        self.assertEqual(status, 502)
        self.assertEqual(reason, "invalid_api_key")
        self.assertIn("api key", msg.lower())

    def test_404_model_not_found_classification(self):
        msg, reason, status = _classify_gemini_error(Exception("404 NOT_FOUND: model not found"))
        self.assertEqual(status, 502)
        self.assertEqual(reason, "model_not_found")
        self.assertIn("model", msg.lower())

    def test_timeout_classification(self):
        msg, reason, status = _classify_gemini_error(TimeoutError("deadline exceeded"))
        self.assertEqual(status, 504)
        self.assertEqual(reason, "timeout")
        self.assertIn("timed out", msg.lower())

    def test_route_preserves_503_status_without_duplicate_calls(self):
        calls = []

        def fake_503(*args, **kwargs):
            calls.append(1)
            err = Exception("503 Service Unavailable: overloaded secret-token")
            err.code = 503
            raise err

        req = TutorChatRequest(topic="Arrays", message="Explain indexing.")
        with patch.dict(
            os.environ,
            {
                "LLM_PROVIDER": "gemini",
                "GEMINI_API_KEY": "test-placeholder-not-real",
                "GEMINI_MODEL": "gemini-3.1-flash-lite",
            },
        ), patch("app.services.ai_service._GENAI_AVAILABLE", True), patch(
            "app.routes.tutor.ai_tutor_service._call_gemini_sync", side_effect=fake_503
        ):
            with self.assertRaises(HTTPException) as ctx:
                asyncio.run(tutor_chat(req))

        self.assertEqual(len(calls), 1, "Must not automatically retry 503 responses.")
        self.assertEqual(ctx.exception.status_code, 503)
        self.assertIn("temporarily unavailable", ctx.exception.detail.lower())
        self.assertNotIn("secret-token", ctx.exception.detail)
        self.assertNotIn("test-placeholder-not-real", ctx.exception.detail)


if __name__ == "__main__":
    unittest.main()
