"""Practice & Assessment evaluation routes."""

from fastapi import APIRouter
from ..schemas.material import AssessmentEvaluateRequest
from ..services.material_service import material_service
from ..services.memory_service import memory_service
from ..schemas.memory import MemoryUpdateRequest, PracticeAnswerRecord

router = APIRouter(prefix="/api/assessments", tags=["Assessments"])


@router.post("/evaluate")
async def evaluate_assessment(payload: AssessmentEvaluateRequest):
    """Evaluate objective + descriptive answers and update long-term learning memory."""
    evaluated = material_service.evaluate_assessment(payload)
    memory_update = memory_service.update_memory(
        MemoryUpdateRequest(
            student_id=payload.student_id,
            topic=payload.topic,
            duration_minutes=payload.duration_minutes,
            answers=[
                PracticeAnswerRecord(
                    concept=r["concept"],
                    mistake_tag=None if r["is_correct"] else f"Needs review: {r['concept']}",
                    is_correct=r["is_correct"],
                )
                for r in evaluated["results"]
            ],
        )
    )
    return {
        "assessment": evaluated,
        "memory_update": memory_update.model_dump(),
    }


@router.get("/history")
async def get_assessment_history():
    """Return past evaluated assessments."""
    return {"assessments": material_service.assessment_history}
