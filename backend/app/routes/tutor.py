"""Tutor API routes with clean validation, status check, and safe error handling."""

from fastapi import APIRouter, HTTPException
from ..schemas.session import TutorChatRequest, TutorChatResponse
from ..services.ai_service import TutorServiceError, ai_tutor_service

router = APIRouter(prefix="/api/tutor", tags=["AI Tutor"])


@router.get("/status")
async def tutor_status():
    """Expose non-secret AI mode metadata so the UI shows Real AI vs Simulated Mode."""
    return ai_tutor_service.get_status()


@router.post("/chat", response_model=TutorChatResponse)
async def tutor_chat(payload: TutorChatRequest) -> TutorChatResponse:
    """Generate a memory-aware tutoring response via Gemini API."""
    try:
        return await ai_tutor_service.generate_reply(payload)
    except TutorServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
