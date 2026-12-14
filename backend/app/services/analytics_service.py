import uuid
from collections import Counter
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.models import (
    Booking,
    Member,
    MemberInterest,
    Offer,
    Rating,
    TimeSlot,
    Transaction,
    Wallet,
)
from app.schemas import (
    CategoryMetricOut,
    CommunityStatsOut,
    LeaderboardEntryOut,
    LearnerLeaderboardEntryOut,
    MemberAnalyticsOut,
    MemberOut,
    MentorProfileOut,
    RatingOut,
    RecommendationOut,
)
from app.services.achievement_service import evaluate_and_unlock_achievements
from app.services.exceptions import NotFoundError
from app.services.marketplace_service import list_offers
from app.utils.time_utils import now_ist


def get_community_stats(db: Session) -> CommunityStatsOut:
    current_time = now_ist()
    total_offers = db.query(Offer).count()
    active_members = db.query(Member).count()
    completed_sessions = (
        db.query(Booking).filter(Booking.status == "COMPLETED").count()
    )
    total_bookings = db.query(Booking).count()
    total_open_slots = (
        db.query(TimeSlot)
        .filter(TimeSlot.is_booked.is_(False), TimeSlot.start_time > current_time)
        .count()
    )
    return CommunityStatsOut(
        total_offers=total_offers,
        active_members=active_members,
        completed_sessions=completed_sessions,
        total_bookings=total_bookings,
        total_open_slots=total_open_slots,
    )


def get_leaderboard(db: Session) -> list[LeaderboardEntryOut]:
    members = db.query(Member).all()
    entries = []

    for m in members:
        completed_taught = (
            db.query(Booking)
            .filter(Booking.mentor_id == m.id, Booking.status == "COMPLETED")
            .count()
        )
        credits_earned = (
            db.query(func.coalesce(func.sum(Transaction.amount), 0))
            .filter(
                Transaction.member_id == m.id,
                Transaction.transaction_type == "EARNING",
            )
            .scalar()
        )
        offers_count = db.query(Offer).filter(Offer.mentor_id == m.id).count()
        avg_rating, total_ratings = (
            db.query(
                func.coalesce(func.avg(Rating.stars), 0.0),
                func.count(Rating.id),
            )
            .filter(Rating.mentor_id == m.id)
            .first()
        )

        entries.append(
            {
                "member_id": m.id,
                "member_name": m.name,
                "department": m.department,
                "year_of_study": m.year_of_study,
                "avatar_url": m.avatar_url,
                "completed_sessions_taught": int(completed_taught),
                "credits_earned": int(credits_earned),
                "offers_count": int(offers_count),
                "average_rating": round(float(avg_rating), 2),
                "total_ratings": int(total_ratings),
            }
        )

    entries.sort(
        key=lambda e: (
            e["completed_sessions_taught"],
            e["credits_earned"],
            e["average_rating"],
            e["offers_count"],
        ),
        reverse=True,
    )

    return [
        LeaderboardEntryOut(rank=idx + 1, **item) for idx, item in enumerate(entries)
    ]


def get_learner_leaderboard(db: Session) -> list[LearnerLeaderboardEntryOut]:
    members = db.query(Member).all()
    entries = []

    for m in members:
        completed_learned = (
            db.query(Booking)
            .filter(Booking.learner_id == m.id, Booking.status == "COMPLETED")
            .count()
        )
        unique_skills_learned = (
            db.query(func.count(func.distinct(Booking.offer_id)))
            .filter(Booking.learner_id == m.id, Booking.status == "COMPLETED")
            .scalar()
            or 0
        )
        credits_spent = (
            db.query(func.coalesce(func.sum(Transaction.amount), 0))
            .filter(
                Transaction.member_id == m.id,
                Transaction.transaction_type == "BOOKING",
            )
            .scalar()
        )
        entries.append(
            {
                "member_id": m.id,
                "member_name": m.name,
                "department": m.department,
                "year_of_study": m.year_of_study,
                "avatar_url": m.avatar_url,
                "completed_sessions_learned": int(completed_learned),
                "unique_skills_learned": int(unique_skills_learned),
                "credits_spent": abs(int(credits_spent)),
            }
        )

    entries.sort(
        key=lambda e: (
            e["completed_sessions_learned"],
            e["unique_skills_learned"],
            e["credits_spent"],
        ),
        reverse=True,
    )

    return [
        LearnerLeaderboardEntryOut(rank=idx + 1, **item)
        for idx, item in enumerate(entries)
    ]


def get_member_interests(db: Session, member_id: str) -> list[str]:
    member = db.query(Member).filter(Member.id == member_id).first()
    if not member:
        raise NotFoundError(f"Member '{member_id}' not found.")
    rows = (
        db.query(MemberInterest)
        .filter(MemberInterest.member_id == member_id)
        .order_by(MemberInterest.category.asc())
        .all()
    )
    return [r.category for r in rows]


def update_member_interests(
    db: Session, member_id: str, categories: list[str]
) -> list[str]:
    member = db.query(Member).filter(Member.id == member_id).first()
    if not member:
        raise NotFoundError(f"Member '{member_id}' not found.")

    db.query(MemberInterest).filter(MemberInterest.member_id == member_id).delete()
    for cat in categories:
        db.add(
            MemberInterest(
                id=f"int-{uuid.uuid4().hex[:10]}",
                member_id=member_id,
                category=cat,
            )
        )
    db.commit()
    return categories


def get_recommendations(db: Session, member_id: str) -> list[RecommendationOut]:
    member = db.query(Member).filter(Member.id == member_id).first()
    if not member:
        raise NotFoundError(f"Member '{member_id}' not found.")

    past_bookings = (
        db.query(Booking)
        .options(joinedload(Booking.offer))
        .filter(Booking.learner_id == member_id, Booking.status != "CANCELLED")
        .all()
    )
    booked_offer_ids = {b.offer_id for b in past_bookings}
    category_counts = Counter(b.offer.category for b in past_bookings if b.offer)
    explicit_interests = set(get_member_interests(db, member_id))

    all_offers = list_offers(db)
    candidates = [
        o for o in all_offers if o.mentor_id != member_id and not o.is_fully_booked
    ]

    scored: list[tuple[tuple, RecommendationOut]] = []
    for offer in candidates:
        interest_match = 1 if offer.category in explicit_interests else 0
        history_score = category_counts.get(offer.category, 0)
        unseen_bonus = 1 if offer.id not in booked_offer_ids else 0

        if interest_match and history_score > 0:
            reason = f"Matches your saved interest & past sessions in {offer.category}"
        elif interest_match:
            reason = f"Matches your saved interest in {offer.category}"
        elif history_score > 0:
            reason = f"Builds on your previous {offer.category} sessions"
        elif offer.average_rating >= 4.0 and offer.rating_count > 0:
            reason = f"Top-rated peer session ({offer.average_rating:.1f} stars)"
        else:
            reason = f"Open {offer.level} session in {offer.category}"

        sort_key = (
            interest_match * 2 + history_score,
            unseen_bonus,
            offer.average_rating,
            offer.open_slots_count,
        )
        scored.append((sort_key, RecommendationOut(offer=offer, reason=reason)))

    scored.sort(key=lambda pair: pair[0], reverse=True)
    return [item for _, item in scored[:4]]


def get_member_analytics(db: Session, member_id: str) -> MemberAnalyticsOut:
    member = db.query(Member).filter(Member.id == member_id).first()
    if not member:
        raise NotFoundError(f"Member '{member_id}' not found.")

    wallet = db.query(Wallet).filter(Wallet.member_id == member_id).first()
    transactions = db.query(Transaction).filter(Transaction.member_id == member_id).all()

    credits_earned = sum(t.amount for t in transactions if t.transaction_type == "EARNING")
    credits_spent = abs(sum(t.amount for t in transactions if t.transaction_type == "BOOKING"))
    credits_refunded = sum(t.amount for t in transactions if t.transaction_type == "REFUND")

    all_member_bookings = (
        db.query(Booking)
        .options(joinedload(Booking.offer))
        .filter((Booking.learner_id == member_id) | (Booking.mentor_id == member_id))
        .all()
    )

    sessions_completed = sum(1 for b in all_member_bookings if b.status == "COMPLETED")
    sessions_attended = sum(
        1 for b in all_member_bookings if b.learner_id == member_id and b.status == "COMPLETED"
    )
    skills_taught = sum(
        1 for b in all_member_bookings if b.mentor_id == member_id and b.status == "COMPLETED"
    )
    skills_learned_count = len(
        {
            b.offer_id
            for b in all_member_bookings
            if b.learner_id == member_id and b.status == "COMPLETED"
        }
    )
    sessions_booked_active = sum(
        1 for b in all_member_bookings if b.learner_id == member_id and b.status == "BOOKED"
    )

    cat_sessions: Counter[str] = Counter()
    cat_credits: Counter[str] = Counter()
    for b in all_member_bookings:
        if b.status != "CANCELLED" and b.offer:
            cat_sessions[b.offer.category] += 1
            cat_credits[b.offer.category] += b.credits_cost

    category_activity = [
        CategoryMetricOut(
            category=cat,
            sessions=count,
            credits=cat_credits[cat],
        )
        for cat, count in cat_sessions.most_common()
    ]

    return MemberAnalyticsOut(
        member_id=member.id,
        member_name=member.name,
        sessions_attended=sessions_attended,
        sessions_completed=sessions_completed,
        skills_taught=skills_taught,
        skills_learned_count=skills_learned_count,
        sessions_booked_active=sessions_booked_active,
        credits_earned=credits_earned,
        credits_spent=credits_spent,
        credits_refunded=credits_refunded,
        current_balance=wallet.balance if wallet else 0,
        category_activity=category_activity,
    )


def get_mentor_profile(db: Session, mentor_id: str) -> MentorProfileOut:
    member = (
        db.query(Member)
        .options(joinedload(Member.wallet))
        .filter(Member.id == mentor_id)
        .first()
    )
    if not member:
        raise NotFoundError(f"Mentor '{mentor_id}' not found.")

    offers = list_offers(db, mentor_id=mentor_id)
    total_completed_sessions = (
        db.query(Booking)
        .filter(Booking.mentor_id == mentor_id, Booking.status == "COMPLETED")
        .count()
    )
    active_bookings_count = (
        db.query(Booking)
        .filter(Booking.learner_id == mentor_id, Booking.status == "BOOKED")
        .count()
    )
    completed_sessions_count = (
        db.query(Booking)
        .filter(
            (Booking.learner_id == mentor_id) | (Booking.mentor_id == mentor_id),
            Booking.status == "COMPLETED",
        )
        .count()
    )

    ratings = (
        db.query(Rating)
        .options(joinedload(Rating.booking).joinedload(Booking.learner))
        .filter(Rating.mentor_id == mentor_id)
        .order_by(Rating.created_at.desc())
        .all()
    )
    total_reviews = len(ratings)
    avg_rating = (
        round(sum(r.stars for r in ratings) / total_reviews, 2)
        if total_reviews > 0
        else 0.0
    )

    recent_reviews = [
        RatingOut(
            id=r.id,
            booking_id=r.booking_id,
            offer_id=r.offer_id,
            mentor_id=r.mentor_id,
            learner_id=r.learner_id,
            learner_name=r.booking.learner.name if r.booking and r.booking.learner else "",
            stars=r.stars,
            comment=r.comment,
            created_at=r.created_at,
        )
        for r in ratings[:8]
    ]

    achievements = evaluate_and_unlock_achievements(db, mentor_id, commit=True)

    member_out = MemberOut(
        id=member.id,
        name=member.name,
        department=member.department,
        year_of_study=member.year_of_study,
        bio=member.bio,
        avatar_url=member.avatar_url,
        teaching_experience=member.teaching_experience,
        wallet_balance=member.wallet.balance if member.wallet else 0,
        starting_credits=member.wallet.starting_credits if member.wallet else 10,
        offers_count=len(offers),
        active_bookings_count=active_bookings_count,
        completed_sessions_count=completed_sessions_count,
    )

    return MentorProfileOut(
        member=member_out,
        total_completed_sessions=total_completed_sessions,
        average_rating=avg_rating,
        total_reviews=total_reviews,
        offers=offers,
        achievements=achievements,
        recent_reviews=recent_reviews,
    )
