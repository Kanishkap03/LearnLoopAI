"""Long-term learning memory API routes."""

from fastapi import APIRouter, Query
from ..schemas.memory import (
    MemorySnapshotResponse,
    MemoryUpdateRequest,
    MemoryUpdateResponse,
)
from ..services.memory_service import memory_service

router = APIRouter(prefix="/api/memory", tags=["Learning Memory"])


@router.get("", response_model=MemorySnapshotResponse)
async def get_memory(
    student_id: str = Query(default="stu-alex-morgan"),
    topic: str = Query(default="Arrays"),
) -> MemorySnapshotResponse:
    """Fetch stored topic mastery, weak memories, and retrieval preview."""
    return memory_service.get_snapshot(student_id=student_id, topic=topic)


@router.post("/update", response_model=MemoryUpdateResponse)
async def update_memory(payload: MemoryUpdateRequest) -> MemoryUpdateResponse:
    """Update student mastery and mistake memory after a practice session."""
    return memory_service.update_memory(payload)
