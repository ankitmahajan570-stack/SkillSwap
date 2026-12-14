import uuid

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models import Achievement, Booking, Member, MemberAchievement, Rating
from app.schemas import AchievementOut
from app.services.exceptions import NotFoundError
from app.services.notification_service import create_notification
from app.utils.time_utils import now_ist


def _compute_member_metrics(db: Session, member_id: str) -> dict[str, int]:
    completed_as_learner = (
        db.query(Booking)
        .filter(Booking.learner_id == member_id, Booking.status == "COMPLETED")
        .count()
    )
    completed_as_mentor = (
        db.query(Booking)
        .filter(Booking.mentor_id == member_id, Booking.status == "COMPLETED")
        .count()
    )
    unique_skills_learned = (
        db.query(func.count(func.distinct(Booking.offer_id)))
        .filter(Booking.learner_id == member_id, Booking.status == "COMPLETED")
        .scalar()
        or 0
    )
    avg_rating, rating_count = (
        db.query(
            func.coalesce(func.avg(Rating.stars), 0.0),
            func.count(Rating.id),
        )
        .filter(Rating.mentor_id == member_id)
        .first()
    )

    # Community Star requires avg >= 4.5 with at least 2 reviews
    # Encode as 0..50 integer scale (avg * 10) when rating_count >= 2
    community_star_score = int(round(float(avg_rating) * 10)) if int(rating_count) >= 2 else 0

    return {
        "completed_as_learner": int(completed_as_learner),
        "completed_as_mentor": int(completed_as_mentor),
        "unique_skills_learned": int(unique_skills_learned),
        "community_star_score": community_star_score,
    }


def evaluate_and_unlock_achievements(
    db: Session, member_id: str, commit: bool = False
) -> list[AchievementOut]:
    member = db.query(Member).filter(Member.id == member_id).first()
    if not member:
        raise NotFoundError(f"Member '{member_id}' not found.")

    achievements = db.query(Achievement).order_by(Achievement.target_value.asc()).all()
    metrics = _compute_member_metrics(db, member_id)
    existing_unlocks = {
        ma.achievement_id: ma
        for ma in db.query(MemberAchievement)
        .filter(MemberAchievement.member_id == member_id)
        .all()
    }

    results: list[AchievementOut] = []
    for ach in achievements:
        current_val = metrics.get(ach.metric_key, 0)
        unlocked_row = existing_unlocks.get(ach.id)

        if not unlocked_row and current_val >= ach.target_value:
            unlocked_row = MemberAchievement(
                id=f"mach-{uuid.uuid4().hex[:10]}",
                member_id=member_id,
                achievement_id=ach.id,
                unlocked_at=now_ist(),
            )
            db.add(unlocked_row)
            create_notification(
                db,
                member_id=member_id,
                event_type="NEW_ACHIEVEMENT",
                title=f"Achievement Unlocked: {ach.title}",
                message=ach.description,
                related_id=ach.code,
            )

        is_unlocked = unlocked_row is not None
        progress_cur = min(current_val, ach.target_value)
        pct = (
            100
            if is_unlocked
            else int(round((progress_cur / max(1, ach.target_value)) * 100))
        )

        results.append(
            AchievementOut(
                id=ach.id,
                code=ach.code,
                title=ach.title,
                description=ach.description,
                icon=ach.icon,
                target_value=ach.target_value,
                progress_current=progress_cur,
                progress_percent=pct,
                unlocked=is_unlocked,
                unlocked_at=unlocked_row.unlocked_at if unlocked_row else None,
            )
        )

    if commit:
        db.commit()

    return results
