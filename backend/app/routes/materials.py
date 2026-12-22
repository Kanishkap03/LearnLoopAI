"""Study Materials & Grounded Question Generation routes."""

import os
import uuid
from fastapi import APIRouter, File, HTTPException, UploadFile
from ..schemas.material import (
    ChapterSummary,
    QuestionGenerationRequest,
    QuestionGenerationResponse,
    StudyMaterialRecord,
)
from ..services.material_service import material_service

router = APIRouter(prefix="/api/materials", tags=["Study Materials"])

ALLOWED_EXT = {"pdf", "docx", "pptx"}
MAX_UPLOAD_BYTES = 20 * 1024 * 1024  # 20 MB


@router.get("")
async def list_materials():
    """Return uploaded study materials and chapter summaries."""
    return {"materials": [m.model_dump() for m in material_service.list_materials()]}


@router.post("/upload", response_model=StudyMaterialRecord)
async def upload_material(file: UploadFile = File(...)) -> StudyMaterialRecord:
    """Validate and register an uploaded PDF, DOCX, or PPTX study material.

    Note: Plug in pypdf/pdfplumber, python-docx, or python-pptx here for
    server-side extraction and vector chunking.
    """
    filename = os.path.basename(file.filename or "")
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if ext not in ALLOWED_EXT:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '.{ext}'. Upload PDF, DOCX, or PPTX.",
        )

    content = await file.read(MAX_UPLOAD_BYTES + 1)
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Uploaded file exceeds 20 MB limit.")

    mat_id = f"mat-{uuid.uuid4().hex[:8]}"
    record = StudyMaterialRecord(
        id=mat_id,
        file_name=filename,
        file_type=ext.upper(),
        unit_count=1,
        topics=["Arrays"],
        concepts=["Zero-based indexing", "Bounds"],
        chapters=[
            ChapterSummary(
                id=f"ch-{mat_id}-1",
                number=1,
                title=f"Chapter 1: {filename}",
                summary="Server-side extraction placeholder. Configure pypdf/python-docx/python-pptx for live parsing.",
                concepts=["Zero-based indexing", "Bounds"],
                topics=["Arrays"],
                word_count=len(content.split()),
            )
        ],
        extracted_preview=f"Received {len(content)} bytes ({ext.upper()}).",
    )
    return material_service.register_material(record)


@router.post("/generate-questions", response_model=QuestionGenerationResponse)
async def generate_questions(payload: QuestionGenerationRequest) -> QuestionGenerationResponse:
    """Generate MCQ, True/False, Short Answer & Descriptive questions from uploaded material."""
    return material_service.generate_questions(payload)
