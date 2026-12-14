import logging
import uuid

from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.models import Booking, Offer, Rating
from app.schemas import OfferReviewsSummaryOut, RatingDistributionBucket, RatingOut
from app.services.achievement_service import evaluate_and_unlock_achievements
from app.services.exceptions import (
    BusinessRuleError,
    ConflictError,
    ForbiddenError,
    NotFoundError,
)
from app.services.notification_service import create_notification

logger = logging.getLogger("skillswap")


def rate_booking(
    db: Session, booking_id: str, learner_id: str, stars: int, comment: str = ""
) -> RatingOut:
    if stars < 1 or stars > 5:
        raise BusinessRuleError("Rating must be between 1 and 5 stars.")

    booking = (
        db.query(Booking)
        .options(joinedload(Booking.learner), joinedload(Booking.offer))
        .filter(Booking.id == booking_id)
        .first()
    )
    if not booking:
        raise NotFoundError(f"Booking '{booking_id}' not found.")

    if booking.learner_id != learner_id:
        raise ForbiddenError("Only the learner who attended the session can submit a rating.")

    if booking.status != "COMPLETED":
        raise BusinessRuleError("You can only rate a session after it is COMPLETED.")

    existing = db.query(Rating).filter(Rating.booking_id == booking_id).first()
    if existing:
        raise ConflictError("You have already rated this booking.")

    rating = Rating(
        id=str(uuid.uuid4()),
        booking_id=booking.id,
        offer_id=booking.offer_id,
        mentor_id=booking.mentor_id,
        learner_id=learner_id,
        stars=stars,
        comment=comment.strip(),
    )
    db.add(rating)
    db.flush()

    avg_stars, count_ratings = (
        db.query(
            func.coalesce(func.avg(Rating.stars), 0.0),
            func.count(Rating.id),
        )
        .filter(Rating.offer_id == booking.offer_id)
        .first()
    )

    offer = db.query(Offer).filter(Offer.id == booking.offer_id).first()
    if offer:
        offer.average_rating = round(float(avg_stars), 2)
        offer.rating_count = int(count_ratings)

    skill_name = booking.offer.title if booking.offer else "your session"
    create_notification(
        db,
        member_id=booking.mentor_id,
        event_type="NEW_RATING_RECEIVED",
        title=f"New {stars}-Star Review Received",
        message=f"{booking.learner.name} rated '{skill_name}' {stars}/5 stars.",
        related_id=booking.offer_id,
    )
    evaluate_and_unlock_achievements(db, booking.mentor_id, commit=False)

    db.commit()
    logger.info(
        "Rating %s submitted for booking %s: %d stars (offer avg=%.2f)",
        rating.id,
        booking.id,
        stars,
        offer.average_rating if offer else 0.0,
    )

    return RatingOut(
        id=rating.id,
        booking_id=rating.booking_id,
        offer_id=rating.offer_id,
        mentor_id=rating.mentor_id,
        learner_id=rating.learner_id,
        learner_name=booking.learner.name,
        stars=rating.stars,
        comment=rating.comment,
        created_at=rating.created_at,
    )


def list_offer_ratings(db: Session, offer_id: str) -> list[RatingOut]:
    offer = db.query(Offer).filter(Offer.id == offer_id).first()
    if not offer:
        raise NotFoundError(f"Offer '{offer_id}' not found.")

    ratings = (
        db.query(Rating)
        .options(joinedload(Rating.booking).joinedload(Booking.learner))
        .filter(Rating.offer_id == offer_id)
        .order_by(Rating.created_at.desc())
        .all()
    )

    return [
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
        for r in ratings
    ]


def get_offer_reviews_summary(db: Session, offer_id: str) -> OfferReviewsSummaryOut:
    offer = db.query(Offer).filter(Offer.id == offer_id).first()
    if not offer:
        raise NotFoundError(f"Offer '{offer_id}' not found.")

    reviews = list_offer_ratings(db, offer_id)
    counts = {s: 0 for s in range(1, 6)}
    for rev in reviews:
        if 1 <= rev.stars <= 5:
            counts[rev.stars] += 1

    distribution = [
        RatingDistributionBucket(stars=star, count=counts[star])
        for star in [5, 4, 3, 2, 1]
    ]

    return OfferReviewsSummaryOut(
        offer_id=offer_id,
        average_rating=round(float(offer.average_rating), 2),
        total_reviews=len(reviews),
        distribution=distribution,
        reviews=reviews,
    )
