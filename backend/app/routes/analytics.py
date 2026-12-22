"""Analytics and recommendation API routes."""

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Query
from ..schemas.session import RecommendationsResponse
from ..services.memory_service import memory_service
from ..services.recommendation_service import recommendation_service

router = APIRouter(prefix="/api", tags=["Analytics & Recommendations"])

# Asia/Kolkata (IST) is fixed UTC+05:30 year-round (no DST); works without tzdata on Windows.
IST = timezone(timedelta(hours=5, minutes=30), name="IST")
DEMO_WEEKLY_MINUTES = [22, 35, 20, 24, 30, 28, 25]
DEMO_WEEKLY_SCORES = [78, 84, 90, 75, 68, 65, 40]


@router.get("/analytics/progress")
async def get_progress_analytics(student_id: str = Query(default="stu-alex-morgan")):
    """Return progress summaries with dynamic rolling 7-day calendar dates (IST) & ISO 8601 timestamps."""
    snapshot = memory_service.get_snapshot(student_id)
    avg_accuracy = round(
        sum(t.accuracy for t in snapshot.topics) / max(1, len(snapshot.topics))
    )
    now_utc = datetime.now(timezone.utc)
    today_ist = now_utc.astimezone(IST).date()
    weekly_activity = []
    for idx, offset in enumerate(range(6, -1, -1)):
        day_date = today_ist - timedelta(days=offset)
        weekly_activity.append({
            "date": day_date.isoformat(),
            "day": day_date.strftime("%a %d"),
            "minutes": DEMO_WEEKLY_MINUTES[idx],
            "score": DEMO_WEEKLY_SCORES[idx],
            "is_demo_data": True,
        })

    return {
        "student_id": student_id,
        "generated_at": now_utc.isoformat(),
        "timezone": "Asia/Kolkata",
        "overall_mastery": avg_accuracy,
        "topics": [t.model_dump() for t in snapshot.topics],
        "weekly_activity": weekly_activity,
    }


@router.get("/recommendations", response_model=RecommendationsResponse)
async def get_recommendations(
    student_id: str = Query(default="stu-alex-morgan"),
) -> RecommendationsResponse:
    """Return prioritized adaptive study recommendations."""
    return recommendation_service.generate(student_id)
