"""Tutor chat and recommendation schemas."""

from typing import Dict, List, Optional
from pydantic import BaseModel, Field


class ConversationTurn(BaseModel):
    role: str = Field(..., pattern="^(user|assistant)$")
    text: str = Field(..., min_length=1, max_length=4000)


class TutorChatRequest(BaseModel):
    student_id: str = "stu-alex-morgan"
    subject: str = "Python Programming"
    topic: str = "Arrays"
    message: str = Field(..., min_length=1, max_length=2000)
    conversation_history: List[ConversationTurn] = Field(default_factory=list)
    material_context: List[str] = Field(default_factory=list)
    weak_memories: List[str] = Field(default_factory=list)
    mastered_topics: List[str] = Field(default_factory=list)
    preferences: Dict[str, str] = Field(default_factory=dict)


class TutorChatResponse(BaseModel):
    reply: str
    code_example: Optional[str] = None
    retrieved_memories: List[str] = Field(default_factory=list)
    simulated: bool = True
    provider: str = "simulated-memory-adapter"
    model: Optional[str] = None
    fallback_reason: Optional[str] = None
    learning_observation: Optional[str] = None


class RecommendationItem(BaseModel):
    priority: int
    topic: str
    accuracy: int
    recommended_minutes: int
    action: str
    reason: str


class RecommendationsResponse(BaseModel):
    student_id: str
    headline: str
    items: List[RecommendationItem]
