"""Schemas for Study Materials, Question Generation, and Assessments."""

from typing import List, Optional
from pydantic import BaseModel, Field


class ChapterSummary(BaseModel):
    id: str
    number: int
    title: str
    summary: str
    concepts: List[str] = Field(default_factory=list)
    topics: List[str] = Field(default_factory=list)
    word_count: int = 0


class StudyMaterialRecord(BaseModel):
    id: str
    file_name: str
    file_type: str
    unit_count: int
    topics: List[str] = Field(default_factory=list)
    concepts: List[str] = Field(default_factory=list)
    chapters: List[ChapterSummary] = Field(default_factory=list)
    extracted_preview: str = ""


class QuestionGenerationRequest(BaseModel):
    material_id: str
    chapter_id: Optional[str] = None
    topic: Optional[str] = None
    difficulty: str = "Medium"
    count: int = Field(default=5, ge=1, le=20)
    question_types: List[str] = Field(
        default_factory=lambda: ["mcq", "true_false", "short_answer", "descriptive"]
    )


class GeneratedQuestion(BaseModel):
    id: str
    type: str
    topic: str
    concept: str
    difficulty: str
    marks: int
    question: str
    options: Optional[List[str]] = None
    correct_answer: str
    explanation: str
    source_excerpt: str = ""
    rubric_keywords: List[str] = Field(default_factory=list)


class QuestionGenerationResponse(BaseModel):
    quiz_id: str
    material_id: str
    topic: str
    difficulty: str
    total_marks: int
    simulated: bool = True
    questions: List[GeneratedQuestion]


class AssessmentAnswerSubmission(BaseModel):
    question_id: str
    type: str
    topic: str
    concept: str
    max_marks: int = 1
    student_answer: str = ""
    correct_answer: str = ""
    rubric_keywords: List[str] = Field(default_factory=list)


class AssessmentEvaluateRequest(BaseModel):
    student_id: str = "stu-alex-morgan"
    quiz_id: str
    topic: str
    title: str
    duration_minutes: int = 10
    submissions: List[AssessmentAnswerSubmission]
