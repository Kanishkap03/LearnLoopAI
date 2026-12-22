"""Adaptive study recommendation generator."""

from ..schemas.session import RecommendationItem, RecommendationsResponse
from .memory_service import memory_service


class RecommendationService:
    def generate(self, student_id: str) -> RecommendationsResponse:
        snapshot = memory_service.get_snapshot(student_id)
        sorted_topics = sorted(snapshot.topics, key=lambda t: t.accuracy)
        weakest = sorted_topics[0]

        items = []
        for idx, topic in enumerate(sorted_topics, start=1):
            minutes = 20 if topic.accuracy < 55 else 15 if topic.accuracy < 75 else 8
            action = (
                f"Spend 10 minutes revising {topic.topic.lower()} basics, followed by 5 practice questions."
                if topic.accuracy < 55
                else f"Complete a {minutes}-minute targeted drill to strengthen mastery."
                if topic.accuracy < 75
                else "Quick refresher quiz to maintain strong retention."
            )
            reason = (
                f"Current accuracy is {topic.accuracy}% with repeated mistake patterns."
                if topic.accuracy < 70
                else f"Currently at {topic.accuracy}% — nearly mastered."
            )
            items.append(
                RecommendationItem(
                    priority=idx,
                    topic=topic.topic,
                    accuracy=topic.accuracy,
                    recommended_minutes=minutes,
                    action=action,
                    reason=reason,
                )
            )

        headline = (
            f"Your {weakest.topic.lower()} performance is currently {weakest.accuracy}%. "
            f"We recommend spending 10 minutes revising {weakest.topic.lower()}, followed by 5 practice questions."
        )
        return RecommendationsResponse(
            student_id=student_id,
            headline=headline,
            items=items,
        )


recommendation_service = RecommendationService()
