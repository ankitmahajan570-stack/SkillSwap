import logging
from typing import Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models import Booking, Member, Offer
from app.schemas import (
    AchievementOut,
    AuthMemberOut,
    AuthResponse,
    BookingCancelRequest,
    BookingCompleteRequest,
    BookingCreateRequest,
    BookingOut,
    CategoryOut,
    CommunityStatsOut,
    DemoSessionRequest,
    InterestsUpdateRequest,
    LeaderboardEntryOut,
    LearnerLeaderboardEntryOut,
    LoginRequest,
    MemberAnalyticsOut,
    MemberOut,
    MentorProfileOut,
    MessageCreateRequest,
    MessageOut,
    NotificationOut,
    OfferCreateRequest,
    OfferOut,
    OfferReviewsSummaryOut,
    OfferUpdateRequest,
    ProfileUpdateRequest,
    RatingCreateRequest,
    RatingOut,
    RecommendationOut,
    RegisterRequest,
    SlotAddRequest,
    TimeSlotOut,
    TransactionOut,
    UnreadMessagesOut,
    WalletSummaryOut,
)
from app.seed import seed_database
from app.services import (
    achievement_service,
    analytics_service,
    auth_service,
    booking_service,
    marketplace_service,
    message_service,
    notification_service,
    rating_service,
    wallet_service,
)
from app.services.auth_service import get_current_member
from app.services.exceptions import ForbiddenError, NotFoundError
from app.utils.time_utils import now_ist

logger = logging.getLogger("skillswap")
router = APIRouter(prefix="/api")


def _require_self(current_member: Member, target_member_id: str, action: str = "access this resource") -> None:
    if current_member.id != target_member_id:
        raise ForbiddenError(f"You are not authorized to {action} for another member.")


def _serialize_member(member: Member, db: Session) -> MemberOut:
    offers_count = db.query(Offer).filter(Offer.mentor_id == member.id).count()
    active_bookings_count = (
        db.query(Booking)
        .filter(Booking.learner_id == member.id, Booking.status == "BOOKED")
        .count()
    )
    completed_sessions_count = (
        db.query(Booking)
        .filter(
            (Booking.learner_id == member.id) | (Booking.mentor_id == member.id),
            Booking.status == "COMPLETED",
        )
        .count()
    )
    return MemberOut(
        id=member.id,
        name=member.name,
        department=member.department,
        year_of_study=member.year_of_study,
        bio=member.bio,
        avatar_url=member.avatar_url,
        teaching_experience=member.teaching_experience,
        wallet_balance=member.wallet.balance if member.wallet else 0,
        starting_credits=member.wallet.starting_credits if member.wallet else 10,
        offers_count=offers_count,
        active_bookings_count=active_bookings_count,
        completed_sessions_count=completed_sessions_count,
    )


@router.get("/health", tags=["System"])
def health_check():
    return {
        "status": "ok",
        "timezone": "Asia/Kolkata",
        "server_time_ist": now_ist().isoformat(),
        "demo_mode": auth_service.is_demo_mode_enabled(),
    }


@router.post(
    "/auth/register",
    response_model=AuthResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Authentication"],
)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    return auth_service.register_member(db, payload)


@router.post("/auth/login", response_model=AuthResponse, tags=["Authentication"])
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    return auth_service.login_member(db, payload)


@router.post("/auth/demo-session", response_model=AuthResponse, tags=["Authentication"])
def demo_session(payload: DemoSessionRequest, db: Session = Depends(get_db)):
    return auth_service.start_demo_session(db, payload.member_id)


@router.get("/auth/me", response_model=AuthMemberOut, tags=["Authentication"])
def get_me(
    current_member: Member = Depends(get_current_member),
    db: Session = Depends(get_db),
):
    return auth_service._serialize_auth_member(current_member, db)


@router.patch("/auth/me", response_model=AuthMemberOut, tags=["Authentication"])
def update_me(
    payload: ProfileUpdateRequest,
    current_member: Member = Depends(get_current_member),
    db: Session = Depends(get_db),
):
    return auth_service.update_member_profile(db, current_member, payload)


@router.get("/categories", response_model=list[CategoryOut], tags=["Marketplace"])
def get_categories(db: Session = Depends(get_db)):
    return marketplace_service.get_categories_with_counts(db)


@router.get("/members", response_model=list[MemberOut], tags=["Members"])
def get_members(db: Session = Depends(get_db)):
    members = (
        db.query(Member)
        .options(joinedload(Member.wallet))
        .order_by(Member.name.asc())
        .all()
    )
    return [_serialize_member(m, db) for m in members]


@router.get("/members/{member_id}", response_model=MemberOut, tags=["Members"])
def get_member(member_id: str, db: Session = Depends(get_db)):
    member = (
        db.query(Member)
        .options(joinedload(Member.wallet))
        .filter(Member.id == member_id)
        .first()
    )
    if not member:
        raise NotFoundError(f"Member '{member_id}' not found.")
    return _serialize_member(member, db)


@router.get("/mentors/{mentor_id}", response_model=MentorProfileOut, tags=["Mentors"])
def get_mentor_profile(mentor_id: str, db: Session = Depends(get_db)):
    return analytics_service.get_mentor_profile(db, mentor_id)


@router.get(
    "/members/{member_id}/wallet",
    response_model=WalletSummaryOut,
    tags=["Wallet"],
)
def get_member_wallet(
    member_id: str,
    current_member: Member = Depends(get_current_member),
    db: Session = Depends(get_db),
):
    _require_self(current_member, member_id, "view wallet details")
    return wallet_service.get_wallet_summary(db, member_id)


@router.get(
    "/members/{member_id}/transactions",
    response_model=list[TransactionOut],
    tags=["Wallet"],
)
def get_member_transactions(
    member_id: str,
    current_member: Member = Depends(get_current_member),
    db: Session = Depends(get_db),
):
    _require_self(current_member, member_id, "view wallet transactions")
    return wallet_service.get_member_transactions(db, member_id)


@router.get(
    "/members/{member_id}/bookings",
    response_model=list[BookingOut],
    tags=["Bookings"],
)
def get_member_bookings(
    member_id: str,
    role: str = Query("all", pattern="^(all|learner|mentor)$"),
    current_member: Member = Depends(get_current_member),
    db: Session = Depends(get_db),
):
    _require_self(current_member, member_id, "view bookings")
    return booking_service.list_member_bookings(db, member_id, role=role)


@router.get("/offers", response_model=list[OfferOut], tags=["Marketplace"])
def get_offers(
    search: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    level: Optional[str] = Query(None),
    mentor_id: Optional[str] = Query(None),
    min_credits: Optional[int] = Query(None, ge=1, le=5),
    max_credits: Optional[int] = Query(None, ge=1, le=5),
    min_rating: Optional[float] = Query(None, ge=0.0, le=5.0),
    available_only: bool = Query(False),
    sort_by: Optional[str] = Query(
        None, pattern="^(credit_cost|average_rating|open_slots|experience|title|mentor_name)$"
    ),
    sort_order: str = Query("asc", pattern="^(asc|desc)$"),
    db: Session = Depends(get_db),
):
    return marketplace_service.list_offers(
        db,
        search=search,
        category=category,
        level=level,
        mentor_id=mentor_id,
        min_credits=min_credits,
        max_credits=max_credits,
        min_rating=min_rating,
        available_only=available_only,
        sort_by=sort_by,
        sort_order=sort_order,
    )


@router.get("/offers/{offer_id}", response_model=OfferOut, tags=["Marketplace"])
def get_offer(offer_id: str, db: Session = Depends(get_db)):
    return marketplace_service.get_offer(db, offer_id)


@router.get(
    "/offers/{offer_id}/similar",
    response_model=list[OfferOut],
    tags=["Marketplace"],
)
def get_similar_offers(offer_id: str, db: Session = Depends(get_db)):
    return marketplace_service.get_similar_offers(db, offer_id)


@router.get(
    "/offers/{offer_id}/slots",
    response_model=list[TimeSlotOut],
    tags=["Marketplace"],
)
def get_offer_slots(offer_id: str, db: Session = Depends(get_db)):
    return marketplace_service.get_offer_slots(db, offer_id)


@router.post(
    "/offers",
    response_model=OfferOut,
    status_code=status.HTTP_201_CREATED,
    tags=["Marketplace"],
)
def create_offer(
    payload: OfferCreateRequest,
    current_member: Member = Depends(get_current_member),
    db: Session = Depends(get_db),
):
    _require_self(current_member, payload.mentor_id, "publish offers")
    return marketplace_service.create_offer(db, payload)


@router.patch(
    "/offers/{offer_id}",
    response_model=OfferOut,
    tags=["Marketplace"],
)
def update_offer(
    offer_id: str,
    payload: OfferUpdateRequest,
    current_member: Member = Depends(get_current_member),
    db: Session = Depends(get_db),
):
    _require_self(current_member, payload.mentor_id, "edit offers")
    return marketplace_service.update_offer(db, offer_id, payload)


@router.delete(
    "/offers/{offer_id}",
    tags=["Marketplace"],
)
def delete_offer(
    offer_id: str,
    mentor_id: Optional[str] = Query(None),
    current_member: Member = Depends(get_current_member),
    db: Session = Depends(get_db),
):
    if mentor_id is not None:
        _require_self(current_member, mentor_id, "delete offers")
    return marketplace_service.delete_offer(db, offer_id, mentor_id=current_member.id)


@router.post(
    "/offers/{offer_id}/slots",
    response_model=OfferOut,
    status_code=status.HTTP_201_CREATED,
    tags=["Marketplace"],
)
def add_offer_slots(
    offer_id: str,
    payload: SlotAddRequest,
    current_member: Member = Depends(get_current_member),
    db: Session = Depends(get_db),
):
    _require_self(current_member, payload.mentor_id, "add time slots")
    return marketplace_service.add_offer_slots(db, offer_id, payload)


@router.delete(
    "/offers/{offer_id}/slots/{slot_id}",
    response_model=OfferOut,
    tags=["Marketplace"],
)
def delete_offer_slot(
    offer_id: str,
    slot_id: str,
    mentor_id: Optional[str] = Query(None),
    current_member: Member = Depends(get_current_member),
    db: Session = Depends(get_db),
):
    if mentor_id is not None:
        _require_self(current_member, mentor_id, "delete time slots")
    return marketplace_service.delete_offer_slot(
        db, offer_id, slot_id, mentor_id=current_member.id
    )


@router.post(
    "/bookings",
    response_model=BookingOut,
    status_code=status.HTTP_201_CREATED,
    tags=["Bookings"],
)
def create_booking(
    payload: BookingCreateRequest,
    current_member: Member = Depends(get_current_member),
    db: Session = Depends(get_db),
):
    _require_self(current_member, payload.learner_id, "book sessions")
    return booking_service.create_booking(
        db,
        learner_id=current_member.id,
        offer_id=payload.offer_id,
        slot_id=payload.slot_id,
    )


@router.get("/bookings/{booking_id}", response_model=BookingOut, tags=["Bookings"])
def get_booking(
    booking_id: str,
    current_member: Member = Depends(get_current_member),
    db: Session = Depends(get_db),
):
    booking = booking_service.get_booking(db, booking_id)
    if current_member.id not in (booking.learner_id, booking.mentor_id):
        raise ForbiddenError("Only participants of this booking can view its details.")
    return booking


@router.post(
    "/bookings/{booking_id}/cancel",
    response_model=BookingOut,
    tags=["Bookings"],
)
def cancel_booking(
    booking_id: str,
    payload: Optional[BookingCancelRequest] = None,
    current_member: Member = Depends(get_current_member),
    db: Session = Depends(get_db),
):
    if payload and payload.member_id:
        _require_self(current_member, payload.member_id, "cancel bookings")
    return booking_service.cancel_booking(
        db, booking_id, actor_member_id=current_member.id
    )


@router.post(
    "/bookings/{booking_id}/complete",
    response_model=BookingOut,
    tags=["Bookings"],
)
def complete_booking(
    booking_id: str,
    payload: BookingCompleteRequest,
    current_member: Member = Depends(get_current_member),
    db: Session = Depends(get_db),
):
    _require_self(current_member, payload.mentor_id, "complete sessions")
    return booking_service.complete_booking(
        db, booking_id, mentor_id=current_member.id
    )


@router.post(
    "/bookings/{booking_id}/rating",
    response_model=RatingOut,
    status_code=status.HTTP_201_CREATED,
    tags=["Ratings"],
)
def rate_booking(
    booking_id: str,
    payload: RatingCreateRequest,
    current_member: Member = Depends(get_current_member),
    db: Session = Depends(get_db),
):
    _require_self(current_member, payload.learner_id, "submit ratings")
    return rating_service.rate_booking(
        db,
        booking_id=booking_id,
        learner_id=current_member.id,
        stars=payload.stars,
        comment=payload.comment,
    )


@router.get(
    "/offers/{offer_id}/ratings",
    response_model=list[RatingOut],
    tags=["Ratings"],
)
def get_offer_ratings(offer_id: str, db: Session = Depends(get_db)):
    return rating_service.list_offer_ratings(db, offer_id)


@router.get(
    "/offers/{offer_id}/reviews",
    response_model=OfferReviewsSummaryOut,
    tags=["Ratings"],
)
def get_offer_reviews_summary(offer_id: str, db: Session = Depends(get_db)):
    return rating_service.get_offer_reviews_summary(db, offer_id)


@router.get("/stats", response_model=CommunityStatsOut, tags=["Analytics"])
def get_community_stats(db: Session = Depends(get_db)):
    return analytics_service.get_community_stats(db)


@router.get("/leaderboard", response_model=list[LeaderboardEntryOut], tags=["Analytics"])
def get_leaderboard(db: Session = Depends(get_db)):
    return analytics_service.get_leaderboard(db)


@router.get(
    "/leaderboard/learners",
    response_model=list[LearnerLeaderboardEntryOut],
    tags=["Analytics"],
)
def get_learner_leaderboard(db: Session = Depends(get_db)):
    return analytics_service.get_learner_leaderboard(db)


@router.get(
    "/recommendations/{member_id}",
    response_model=list[RecommendationOut],
    tags=["Analytics"],
)
def get_recommendations(
    member_id: str,
    current_member: Member = Depends(get_current_member),
    db: Session = Depends(get_db),
):
    _require_self(current_member, member_id, "view personalized recommendations")
    return analytics_service.get_recommendations(db, member_id)


@router.get(
    "/analytics/{member_id}",
    response_model=MemberAnalyticsOut,
    tags=["Analytics"],
)
def get_member_analytics(
    member_id: str,
    current_member: Member = Depends(get_current_member),
    db: Session = Depends(get_db),
):
    _require_self(current_member, member_id, "view member analytics")
    return analytics_service.get_member_analytics(db, member_id)


@router.get("/interests/{member_id}", response_model=list[str], tags=["Analytics"])
def get_member_interests(
    member_id: str,
    current_member: Member = Depends(get_current_member),
    db: Session = Depends(get_db),
):
    _require_self(current_member, member_id, "view learning interests")
    return analytics_service.get_member_interests(db, member_id)


@router.put("/interests/{member_id}", response_model=list[str], tags=["Analytics"])
def update_member_interests(
    member_id: str,
    payload: InterestsUpdateRequest,
    current_member: Member = Depends(get_current_member),
    db: Session = Depends(get_db),
):
    _require_self(current_member, member_id, "update learning interests")
    return analytics_service.update_member_interests(db, member_id, payload.categories)


@router.get(
    "/achievements/{member_id}",
    response_model=list[AchievementOut],
    tags=["Gamification"],
)
def get_member_achievements(
    member_id: str,
    current_member: Member = Depends(get_current_member),
    db: Session = Depends(get_db),
):
    _require_self(current_member, member_id, "view achievements")
    return achievement_service.evaluate_and_unlock_achievements(db, member_id, commit=True)


@router.get(
    "/notifications/{member_id}",
    response_model=list[NotificationOut],
    tags=["Notifications"],
)
def get_notifications(
    member_id: str,
    current_member: Member = Depends(get_current_member),
    db: Session = Depends(get_db),
):
    _require_self(current_member, member_id, "view notifications")
    return notification_service.list_notifications(db, member_id)


@router.post(
    "/notifications/{notification_id}/read",
    response_model=NotificationOut,
    tags=["Notifications"],
)
def mark_notification_read(
    notification_id: str,
    member_id: Optional[str] = Query(None),
    current_member: Member = Depends(get_current_member),
    db: Session = Depends(get_db),
):
    if member_id is not None:
        _require_self(current_member, member_id, "modify notifications")
    return notification_service.mark_notification_read(
        db, notification_id=notification_id, member_id=current_member.id
    )


@router.post(
    "/notifications/{member_id}/read-all",
    tags=["Notifications"],
)
def mark_all_notifications_read(
    member_id: str,
    current_member: Member = Depends(get_current_member),
    db: Session = Depends(get_db),
):
    _require_self(current_member, member_id, "modify notifications")
    return notification_service.mark_all_notifications_read(db, member_id)


@router.get(
    "/bookings/{booking_id}/messages",
    response_model=list[MessageOut],
    tags=["Messaging"],
)
def get_booking_messages(
    booking_id: str,
    viewer_id: Optional[str] = Query(None),
    current_member: Member = Depends(get_current_member),
    db: Session = Depends(get_db),
):
    if viewer_id is not None:
        _require_self(current_member, viewer_id, "view booking messages")
    return message_service.get_booking_messages(
        db, booking_id, viewer_id=current_member.id
    )


@router.post(
    "/bookings/{booking_id}/messages",
    response_model=MessageOut,
    status_code=status.HTTP_201_CREATED,
    tags=["Messaging"],
)
def send_booking_message(
    booking_id: str,
    payload: MessageCreateRequest,
    current_member: Member = Depends(get_current_member),
    db: Session = Depends(get_db),
):
    _require_self(current_member, payload.sender_id, "send booking messages")
    return message_service.send_booking_message(
        db, booking_id, sender_id=current_member.id, content=payload.content
    )


@router.get(
    "/members/{member_id}/unread-messages",
    response_model=UnreadMessagesOut,
    tags=["Messaging"],
)
def get_unread_messages(
    member_id: str,
    current_member: Member = Depends(get_current_member),
    db: Session = Depends(get_db),
):
    _require_self(current_member, member_id, "view unread messages")
    return message_service.get_unread_messages_summary(db, member_id)


@router.post("/demo/reset", tags=["System"])
def reset_demo_data(
    current_member: Member = Depends(get_current_member),
    db: Session = Depends(get_db),
):
    if not auth_service.is_demo_mode_enabled():
        raise ForbiddenError("Demo dataset reset is disabled in production mode.")
    logger.info("Demo reset triggered by authenticated member %s.", current_member.id)
    result = seed_database(db, force_reset=True)
    return {
        "status": "reset_complete",
        **result,
    }
