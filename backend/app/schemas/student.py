"""Student profile and preferences schemas."""

from pydantic import BaseModel, Field


class LearningPreferences(BaseModel):
    explanation_style: str = "Simple explanations"
    example_preference: str = "Step-by-step examples"
    practice_style: str = "Short practice questions"
    preferred_duration_minutes: int = Field(default=25, ge=5, le=120)
    learning_speed: str = "Steady & visual"
    memory_enabled: bool = True


class StudentProfile(BaseModel):
    id: str
    name: str
    email: str
    primary_subject: str = "Python Programming"
    streak_days: int = 9
    total_study_hours: float = 18.5
    daily_goal_minutes: int = 25
    preferences: LearningPreferences = Field(default_factory=LearningPreferences)
