"""Long-term learning memory schemas."""

from typing import List, Optional
from pydantic import BaseModel, Field


class WeakMemoryItem(BaseModel):
    id: str
    topic: str
    concept: str
    mistake: str
    incorrect_example: str = ""
    occurrences: int = 1
    severity: str = "medium"
    understanding_level: str = "Needs Revision"
    resolved: bool = False


class TopicMasteryItem(BaseModel):
    topic: str
    subject: str = "Python Programming"
    accuracy: int = Field(ge=0, le=100)
    previous_accuracy: int = Field(ge=0, le=100)
    difficulty: str = "Intermediate"
    sessions_count: int = 0
    minutes_spent: int = 0


class RetrievedMemory(BaseModel):
    label: str
    value: str
    source: str
    relevance: float = Field(ge=0.0, le=1.0)


class MemorySnapshotResponse(BaseModel):
    student_id: str
    topics: List[TopicMasteryItem]
    weak_memories: List[WeakMemoryItem]
    retrieved_preview: List[RetrievedMemory] = Field(default_factory=list)


class PracticeAnswerRecord(BaseModel):
    concept: str
    mistake_tag: Optional[str] = None
    is_correct: bool
    selected_text: str = ""
    correct_text: str = ""


class MemoryUpdateRequest(BaseModel):
    student_id: str = "stu-alex-morgan"
    topic: str
    duration_minutes: int = Field(default=10, ge=1, le=180)
    answers: List[PracticeAnswerRecord]


class MemoryUpdateResponse(BaseModel):
    topic: str
    session_score: int
    accuracy_before: int
    accuracy_after: int
    accuracy_delta: int
    mistakes_recorded: List[str]
    summary: str
