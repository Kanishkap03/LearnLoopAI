"""Long-term student learning memory service (SQLite + future RAG/vector store hook)."""

from typing import Dict, List
from ..schemas.memory import (
    MemorySnapshotResponse,
    MemoryUpdateRequest,
    MemoryUpdateResponse,
    RetrievedMemory,
    TopicMasteryItem,
    WeakMemoryItem,
)

# In-memory seed fallback mirroring frontend Alex Morgan demo dataset.
# Replace reads/writes with SQLAlchemy queries against models.py when persisting server-side.
_DEFAULT_TOPICS: Dict[str, TopicMasteryItem] = {
    "Variables": TopicMasteryItem(
        topic="Variables", accuracy=90, previous_accuracy=78, difficulty="Beginner", sessions_count=4, minutes_spent=150
    ),
    "Conditional Statements": TopicMasteryItem(
        topic="Conditional Statements", accuracy=80, previous_accuracy=68, difficulty="Beginner", sessions_count=3, minutes_spent=135
    ),
    "Functions": TopicMasteryItem(
        topic="Functions", accuracy=75, previous_accuracy=62, difficulty="Intermediate", sessions_count=4, minutes_spent=210
    ),
    "Loops": TopicMasteryItem(
        topic="Loops", accuracy=65, previous_accuracy=52, difficulty="Intermediate", sessions_count=4, minutes_spent=245
    ),
    "Arrays": TopicMasteryItem(
        topic="Arrays", accuracy=40, previous_accuracy=35, difficulty="Intermediate", sessions_count=5, minutes_spent=280
    ),
}

_DEFAULT_WEAK_MEMORIES: List[WeakMemoryItem] = [
    WeakMemoryItem(
        id="wm-1",
        topic="Arrays",
        concept="Zero-based indexing",
        mistake="Confusing index 0 with position 1",
        incorrect_example="scores = [85, 92, 78] -> Answered scores[1] == 85",
        occurrences=4,
        severity="high",
        understanding_level="Needs Revision",
    ),
    WeakMemoryItem(
        id="wm-2",
        topic="Arrays",
        concept="Accessing the last array element",
        mistake="Using arr[len(arr)] instead of arr[-1] or arr[len(arr) - 1]",
        incorrect_example="nums = [10, 20, 30] -> Wrote nums[3] (IndexError)",
        occurrences=3,
        severity="high",
        understanding_level="Needs Revision",
    ),
    WeakMemoryItem(
        id="wm-3",
        topic="Arrays",
        concept="Off-by-one errors",
        mistake="Off-by-one error in range/index boundary",
        incorrect_example="Used range(len(items) - 1) and skipped the final element",
        occurrences=2,
        severity="medium",
        understanding_level="Developing",
    ),
]


class MemoryService:
    """Service orchestrating long-term memory retrieval and updates.

    Future RAG / Vector DB integration point:
    - Inject an embedding client + vector index (e.g. pgvector, Qdrant, Chroma)
    - Embed session summaries and mistake patterns in `update_memory`
    - Replace rule-based matching in `retrieve_for_topic` with semantic similarity search
    """

    def __init__(self) -> None:
        self.topics = {k: v.model_copy() for k, v in _DEFAULT_TOPICS.items()}
        self.weak_memories = [w.model_copy() for w in _DEFAULT_WEAK_MEMORIES]

    def retrieve_for_topic(self, student_id: str, topic: str) -> List[RetrievedMemory]:
        topic_item = self.topics.get(topic) or next(iter(self.topics.values()))
        matching_weak = [w for w in self.weak_memories if w.topic == topic and not w.resolved]

        items = [
            RetrievedMemory(
                label="Previous topic",
                value=f"{topic_item.subject} — {topic_item.topic}",
                source="learning_history",
                relevance=0.99,
            ),
            RetrievedMemory(
                label="Previous difficulty",
                value=matching_weak[0].concept if matching_weak else topic_item.difficulty,
                source="weak_topic_memory",
                relevance=0.96 if matching_weak else 0.72,
            ),
            RetrievedMemory(
                label="Previous mistake",
                value=matching_weak[0].mistake if matching_weak else "No active repeated mistakes",
                source="mistake_tracker",
                relevance=0.95 if matching_weak else 0.6,
            ),
            RetrievedMemory(
                label="Previous accuracy",
                value=f"{topic_item.accuracy}%",
                source="performance_index",
                relevance=0.94,
            ),
        ]
        return items

    def get_snapshot(self, student_id: str, topic: str = "Arrays") -> MemorySnapshotResponse:
        return MemorySnapshotResponse(
            student_id=student_id,
            topics=list(self.topics.values()),
            weak_memories=self.weak_memories,
            retrieved_preview=self.retrieve_for_topic(student_id, topic),
        )

    def update_memory(self, payload: MemoryUpdateRequest) -> MemoryUpdateResponse:
        topic_item = self.topics.get(payload.topic)
        if not topic_item:
            topic_item = TopicMasteryItem(
                topic=payload.topic,
                accuracy=50,
                previous_accuracy=50,
            )
            self.topics[payload.topic] = topic_item

        total = len(payload.answers)
        correct = sum(1 for a in payload.answers if a.is_correct)
        session_score = round((correct / total) * 100) if total else 0

        accuracy_before = topic_item.accuracy
        accuracy_after = max(10, min(100, round(accuracy_before * 0.45 + session_score * 0.55)))
        topic_item.previous_accuracy = accuracy_before
        topic_item.accuracy = accuracy_after
        topic_item.sessions_count += 1
        topic_item.minutes_spent += payload.duration_minutes

        mistakes_recorded: List[str] = []
        for ans in payload.answers:
            if not ans.is_correct and ans.mistake_tag:
                mistakes_recorded.append(ans.mistake_tag)
                existing = next(
                    (w for w in self.weak_memories if w.topic == payload.topic and w.mistake == ans.mistake_tag),
                    None,
                )
                if existing:
                    existing.occurrences += 1
                    existing.severity = "high" if existing.occurrences >= 3 else "medium"
                    existing.resolved = False
                else:
                    self.weak_memories.insert(
                        0,
                        WeakMemoryItem(
                            id=f"wm-{len(self.weak_memories) + 1}",
                            topic=payload.topic,
                            concept=ans.concept,
                            mistake=ans.mistake_tag,
                            incorrect_example=f"Answered {ans.selected_text} instead of {ans.correct_text}",
                            occurrences=1,
                            severity="medium",
                            understanding_level="Needs Revision",
                        ),
                    )

        summary = (
            f"Completed {payload.topic} practice ({correct}/{total}, {session_score}%). "
            f"Accuracy updated from {accuracy_before}% to {accuracy_after}%."
        )

        return MemoryUpdateResponse(
            topic=payload.topic,
            session_score=session_score,
            accuracy_before=accuracy_before,
            accuracy_after=accuracy_after,
            accuracy_delta=accuracy_after - accuracy_before,
            mistakes_recorded=mistakes_recorded,
            summary=summary,
        )


memory_service = MemoryService()
