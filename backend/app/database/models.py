"""SQLAlchemy ORM models for long-term student learning memory."""

from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship
from .db import Base


def _utc_now() -> datetime:
    """Return timezone-aware UTC timestamp (ISO 8601 compatible)."""
    return datetime.now(timezone.utc)


class Student(Base):
    __tablename__ = "students"

    id = Column(String, primary_key=True, index=True)
    name = Column(String, nullable=False)
    email = Column(String, unique=True, index=True, nullable=False)
    primary_subject = Column(String, default="Python Programming")
    explanation_style = Column(String, default="Simple explanations")
    preferred_duration_minutes = Column(Integer, default=25)
    daily_goal_minutes = Column(Integer, default=25)
    streak_days = Column(Integer, default=0)
    total_study_hours = Column(Float, default=0.0)
    created_at = Column(DateTime(timezone=True), default=_utc_now)

    topic_states = relationship("TopicMemory", back_populates="student", cascade="all, delete-orphan")
    weak_memories = relationship("WeakTopicMemory", back_populates="student", cascade="all, delete-orphan")
    sessions = relationship("StudySession", back_populates="student", cascade="all, delete-orphan")


class TopicMemory(Base):
    __tablename__ = "topic_memories"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(String, ForeignKey("students.id"), nullable=False, index=True)
    subject = Column(String, default="Python Programming")
    topic = Column(String, nullable=False, index=True)
    accuracy = Column(Integer, default=0)
    previous_accuracy = Column(Integer, default=0)
    difficulty = Column(String, default="Intermediate")
    sessions_count = Column(Integer, default=0)
    minutes_spent = Column(Integer, default=0)
    updated_at = Column(DateTime(timezone=True), default=_utc_now, onupdate=_utc_now)

    student = relationship("Student", back_populates="topic_states")


class WeakTopicMemory(Base):
    __tablename__ = "weak_topic_memories"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(String, ForeignKey("students.id"), nullable=False, index=True)
    topic = Column(String, nullable=False, index=True)
    concept = Column(String, nullable=False)
    mistake = Column(Text, nullable=False)
    incorrect_example = Column(Text, default="")
    occurrences = Column(Integer, default=1)
    severity = Column(String, default="medium")
    understanding_level = Column(String, default="Needs Revision")
    resolved = Column(Boolean, default=False)
    # Placeholder for future RAG / vector embedding ID
    embedding_id = Column(String, nullable=True)
    last_seen = Column(DateTime(timezone=True), default=_utc_now)

    student = relationship("Student", back_populates="weak_memories")


class StudySession(Base):
    __tablename__ = "study_sessions"

    id = Column(String, primary_key=True, index=True)
    student_id = Column(String, ForeignKey("students.id"), nullable=False, index=True)
    subject = Column(String, default="Python Programming")
    topic = Column(String, nullable=False)
    duration_minutes = Column(Integer, default=15)
    quiz_score = Column(Integer, default=0)
    questions_answered = Column(Integer, default=0)
    correct_answers = Column(Integer, default=0)
    summary = Column(Text, default="")
    mistakes_json = Column(Text, default="[]")
    created_at = Column(DateTime(timezone=True), default=_utc_now)

    student = relationship("Student", back_populates="sessions")
