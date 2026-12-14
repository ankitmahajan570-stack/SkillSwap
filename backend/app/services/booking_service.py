import logging
import uuid
from typing import Optional

from sqlalchemy import text, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.models import Booking, Member, Offer, Rating, TimeSlot, Transaction, Wallet
from app.schemas import BookingOut, RatingOut
from app.services.achievement_service import evaluate_and_unlock_achievements
from app.services.exceptions import (
    BusinessRuleError,
    ConflictError,
    ForbiddenError,
    NotFoundError,
)
from app.services.notification_service import create_notification
from app.services.wallet_service import verify_wallet_ledger_invariant
from app.utils.time_utils import now_ist

logger = logging.getLogger("skillswap")

MAX_ACTIVE_BOOKINGS = 3


def _calculate_refund(credits_cost: int, slot_start_time, current_time) -> int:
    hours_until_start = (slot_start_time - current_time).total_seconds() / 3600.0
    if hours_until_start >= 2.0:
        return credits_cost
    return credits_cost // 2


def _serialize_rating(rating: Optional[Rating]) -> Optional[RatingOut]:
    if not rating:
        return None
    return RatingOut(
        id=rating.id,
        booking_id=rating.booking_id,
        offer_id=rating.offer_id,
        mentor_id=rating.mentor_id,
        learner_id=rating.learner_id,
        learner_name=rating.booking.learner.name if rating.booking and rating.booking.learner else "",
        stars=rating.stars,
        comment=rating.comment,
        created_at=rating.created_at,
    )


def _serialize_booking(booking: Booking, current_time) -> BookingOut:
    can_cancel = booking.status == "BOOKED"
    estimated_refund = (
        _calculate_refund(booking.credits_cost, booking.slot.start_time, current_time)
        if can_cancel
        else 0
    )
    can_complete = (
        booking.status == "BOOKED" and current_time >= booking.slot.start_time
    )
    can_rate = booking.status == "COMPLETED" and booking.rating is None

    return BookingOut(
        id=booking.id,
        offer_id=booking.offer_id,
        slot_id=booking.slot_id,
        skill_title=booking.offer.title,
        category=booking.offer.category,
        level=booking.offer.level,
        mentor_id=booking.mentor_id,
        mentor_name=booking.mentor.name,
        mentor_avatar_url=booking.mentor.avatar_url,
        learner_id=booking.learner_id,
        learner_name=booking.learner.name,
        learner_avatar_url=booking.learner.avatar_url,
        learner_department=booking.learner.department,
        learner_year=booking.learner.year_of_study,
        start_time=booking.slot.start_time,
        end_time=booking.slot.end_time,
        duration_minutes=booking.offer.duration_minutes,
        credits_cost=booking.credits_cost,
        status=booking.status,
        refund_amount=booking.refund_amount,
        cancelled_at=booking.cancelled_at,
        completed_at=booking.completed_at,
        created_at=booking.created_at,
        can_cancel=can_cancel,
        estimated_refund=estimated_refund,
        can_complete=can_complete,
        can_rate=can_rate,
        rating=_serialize_rating(booking.rating),
    )


def _load_booking(db: Session, booking_id: str) -> Booking:
    booking = (
        db.query(Booking)
        .options(
            joinedload(Booking.offer),
            joinedload(Booking.slot),
            joinedload(Booking.learner),
            joinedload(Booking.mentor),
            joinedload(Booking.rating),
        )
        .filter(Booking.id == booking_id)
        .first()
    )
    if not booking:
        raise NotFoundError(f"Booking '{booking_id}' not found.")
    return booking


def create_booking(
    db: Session, learner_id: str, offer_id: str, slot_id: str
) -> BookingOut:
    """Atomically validate all 5 booking rules and create booking + wallet ledger entry."""
    current_time = now_ist()

    try:
        # On SQLite, acquire write lock upfront to serialize concurrent slot booking attempts
        if db.bind and db.bind.dialect.name == "sqlite":
            db.execute(text("BEGIN IMMEDIATE"))

        learner = db.query(Member).filter(Member.id == learner_id).first()
        if not learner:
            raise NotFoundError(f"Learner '{learner_id}' not found.")

        offer = db.query(Offer).filter(Offer.id == offer_id).first()
        if not offer:
            raise NotFoundError(f"Offer '{offer_id}' not found.")

        slot = (
            db.query(TimeSlot)
            .filter(TimeSlot.id == slot_id, TimeSlot.offer_id == offer_id)
            .first()
        )
        if not slot:
            raise NotFoundError(f"Time slot '{slot_id}' not found for offer '{offer_id}'.")

        # Validation 5 — Self Booking
        if offer.mentor_id == learner_id:
            raise BusinessRuleError(
                "You cannot book your own skill offer.", code="SELF_BOOKING"
            )

        # Validation 2 — Slot Unavailable (past or already booked)
        if slot.start_time <= current_time:
            raise BusinessRuleError(
                "This time slot is in the past and cannot be booked.",
                code="SLOT_IN_PAST",
            )
        if slot.is_booked:
            raise ConflictError("This time slot has already been booked by another learner.")

        # Validation 1 — Insufficient Credits
        wallet = db.query(Wallet).filter(Wallet.member_id == learner_id).first()
        if not wallet:
            raise NotFoundError(f"Wallet for member '{learner_id}' not found.")
        if wallet.balance < offer.credit_cost:
            raise BusinessRuleError(
                f"Insufficient credits. Required: {offer.credit_cost}, Available: {wallet.balance}.",
                code="INSUFFICIENT_CREDITS",
            )

        # Validation 3 — Maximum Active Bookings (max 3 BOOKED sessions)
        active_bookings = (
            db.query(Booking)
            .options(joinedload(Booking.slot))
            .filter(Booking.learner_id == learner_id, Booking.status == "BOOKED")
            .all()
        )
        if len(active_bookings) >= MAX_ACTIVE_BOOKINGS:
            raise BusinessRuleError(
                f"Maximum active booking limit reached ({MAX_ACTIVE_BOOKINGS} active Booked sessions). Complete or cancel an existing session first.",
                code="MAX_ACTIVE_BOOKINGS",
            )

        # Validation 4 — Time Overlap against existing Booked sessions
        for existing in active_bookings:
            if (
                existing.slot.start_time < slot.end_time
                and existing.slot.end_time > slot.start_time
            ):
                raise BusinessRuleError(
                    "This slot overlaps with one of your existing Booked sessions.",
                    code="TIME_OVERLAP",
                )

        # Atomic conditional claim on the slot
        claim_result = db.execute(
            update(TimeSlot)
            .where(TimeSlot.id == slot_id, TimeSlot.is_booked.is_(False))
            .values(is_booked=True, updated_at=current_time)
        )
        if claim_result.rowcount != 1:
            raise ConflictError("This time slot has already been booked.")

        booking_id = str(uuid.uuid4())
        booking = Booking(
            id=booking_id,
            offer_id=offer.id,
            slot_id=slot.id,
            learner_id=learner.id,
            mentor_id=offer.mentor_id,
            credits_cost=offer.credit_cost,
            status="BOOKED",
            refund_amount=0,
        )
        db.add(booking)

        # Deduct credits from learner immediately; mentor is NOT credited until completion
        wallet.balance = wallet.balance - offer.credit_cost
        wallet.updated_at = current_time

        tx = Transaction(
            id=str(uuid.uuid4()),
            member_id=learner.id,
            booking_id=booking_id,
            transaction_type="BOOKING",
            amount=-offer.credit_cost,
            description=f"Booked '{offer.title}' with mentor",
        )
        db.add(tx)
        db.flush()

        if not verify_wallet_ledger_invariant(db, learner.id):
            raise BusinessRuleError("Wallet ledger consistency check failed.")

        create_notification(
            db,
            member_id=learner.id,
            event_type="BOOKING_CONFIRMED",
            title="Booking Confirmed",
            message=f"Booked '{offer.title}' for {offer.credit_cost} credits.",
            related_id=booking_id,
        )
        create_notification(
            db,
            member_id=offer.mentor_id,
            event_type="NEW_BOOKING_RECEIVED",
            title="New Session Booked",
            message=f"{learner.name} booked your '{offer.title}' session ({offer.credit_cost} credits held until completion).",
            related_id=booking_id,
        )

        db.commit()
        logger.info(
            "Booking %s created: learner=%s offer=%s slot=%s cost=%d",
            booking_id,
            learner.id,
            offer.id,
            slot.id,
            offer.credit_cost,
        )
        return _serialize_booking(_load_booking(db, booking_id), now_ist())

    except IntegrityError as exc:
        db.rollback()
        logger.warning("Integrity error during booking: %s", exc)
        raise ConflictError("This time slot has already been booked.") from exc
    except Exception:
        db.rollback()
        raise


def get_booking(db: Session, booking_id: str) -> BookingOut:
    booking = _load_booking(db, booking_id)
    return _serialize_booking(booking, now_ist())


def list_member_bookings(
    db: Session, member_id: str, role: str = "all"
) -> list[BookingOut]:
    member = db.query(Member).filter(Member.id == member_id).first()
    if not member:
        raise NotFoundError(f"Member '{member_id}' not found.")

    query = db.query(Booking).options(
        joinedload(Booking.offer),
        joinedload(Booking.slot),
        joinedload(Booking.learner),
        joinedload(Booking.mentor),
        joinedload(Booking.rating),
    )

    if role == "learner":
        query = query.filter(Booking.learner_id == member_id)
    elif role == "mentor":
        query = query.filter(Booking.mentor_id == member_id)
    else:
        query = query.filter(
            (Booking.learner_id == member_id) | (Booking.mentor_id == member_id)
        )

    bookings = query.join(TimeSlot, Booking.slot_id == TimeSlot.id).order_by(
        TimeSlot.start_time.asc()
    ).all()

    current_time = now_ist()
    return [_serialize_booking(b, current_time) for b in bookings]


def cancel_booking(
    db: Session, booking_id: str, actor_member_id: Optional[str] = None
) -> BookingOut:
    current_time = now_ist()
    try:
        if db.bind and db.bind.dialect.name == "sqlite":
            db.execute(text("BEGIN IMMEDIATE"))

        booking = _load_booking(db, booking_id)

        if actor_member_id and actor_member_id != booking.learner_id:
            raise ForbiddenError("Only the learner who booked this session can cancel it.")

        if booking.status == "CANCELLED":
            raise BusinessRuleError("Cancelled bookings cannot be cancelled again.")
        if booking.status == "COMPLETED":
            raise BusinessRuleError("Completed bookings cannot be cancelled.")
        if booking.status != "BOOKED":
            raise BusinessRuleError("Only BOOKED sessions can be cancelled.")

        existing_refund = (
            db.query(Transaction)
            .filter(
                Transaction.booking_id == booking.id,
                Transaction.member_id == booking.learner_id,
                Transaction.transaction_type == "REFUND",
            )
            .first()
        )
        if existing_refund:
            raise ConflictError("Refund has already been processed for this booking.")

        refund_amount = _calculate_refund(
            booking.credits_cost, booking.slot.start_time, current_time
        )

        booking.status = "CANCELLED"
        booking.refund_amount = refund_amount
        booking.cancelled_at = current_time

        # Free the time slot immediately
        booking.slot.is_booked = False
        booking.slot.updated_at = current_time

        learner_wallet = (
            db.query(Wallet).filter(Wallet.member_id == booking.learner_id).first()
        )
        if not learner_wallet:
            raise NotFoundError(f"Wallet for learner '{booking.learner_id}' not found.")

        learner_wallet.balance = learner_wallet.balance + refund_amount
        learner_wallet.updated_at = current_time

        pct_label = "100%" if refund_amount == booking.credits_cost else "50% floor"
        tx = Transaction(
            id=str(uuid.uuid4()),
            member_id=booking.learner_id,
            booking_id=booking.id,
            transaction_type="REFUND",
            amount=refund_amount,
            description=f"Cancelled '{booking.offer.title}' ({pct_label} refund)",
        )
        db.add(tx)
        db.flush()

        if not verify_wallet_ledger_invariant(db, booking.learner_id):
            raise BusinessRuleError("Wallet ledger consistency check failed after refund.")

        create_notification(
            db,
            member_id=booking.learner_id,
            event_type="REFUND_PROCESSED",
            title="Session Cancelled & Refund Processed",
            message=f"Cancelled '{booking.offer.title}'. Refunded {refund_amount} credits ({pct_label}).",
            related_id=booking.id,
        )
        create_notification(
            db,
            member_id=booking.mentor_id,
            event_type="SESSION_CANCELLED",
            title="Booking Cancelled by Learner",
            message=f"{booking.learner.name} cancelled '{booking.offer.title}'. Your time slot is open again.",
            related_id=booking.id,
        )

        db.commit()
        logger.info(
            "Booking %s cancelled: refund=%d credits to %s",
            booking.id,
            refund_amount,
            booking.learner_id,
        )
        return _serialize_booking(_load_booking(db, booking.id), now_ist())
    except Exception:
        db.rollback()
        raise


def complete_booking(db: Session, booking_id: str, mentor_id: str) -> BookingOut:
    current_time = now_ist()
    try:
        if db.bind and db.bind.dialect.name == "sqlite":
            db.execute(text("BEGIN IMMEDIATE"))

        booking = _load_booking(db, booking_id)

        if booking.mentor_id != mentor_id:
            raise ForbiddenError("Only the mentor who owns this offer can complete the session.")

        if booking.status == "CANCELLED":
            raise BusinessRuleError("Cancelled sessions cannot be completed.")
        if booking.status == "COMPLETED":
            raise BusinessRuleError("This session is already marked as COMPLETED.")
        if booking.status != "BOOKED":
            raise BusinessRuleError("Only BOOKED sessions can be completed.")

        if current_time < booking.slot.start_time:
            raise BusinessRuleError(
                "Session cannot be completed before its scheduled start time."
            )

        existing_earning = (
            db.query(Transaction)
            .filter(
                Transaction.booking_id == booking.id,
                Transaction.member_id == booking.mentor_id,
                Transaction.transaction_type == "EARNING",
            )
            .first()
        )
        if existing_earning:
            raise ConflictError("Credits have already been transferred for this booking.")

        booking.status = "COMPLETED"
        booking.completed_at = current_time

        mentor_wallet = (
            db.query(Wallet).filter(Wallet.member_id == booking.mentor_id).first()
        )
        if not mentor_wallet:
            raise NotFoundError(f"Wallet for mentor '{booking.mentor_id}' not found.")

        mentor_wallet.balance = mentor_wallet.balance + booking.credits_cost
        mentor_wallet.updated_at = current_time

        tx = Transaction(
            id=str(uuid.uuid4()),
            member_id=booking.mentor_id,
            booking_id=booking.id,
            transaction_type="EARNING",
            amount=booking.credits_cost,
            description=f"Completed '{booking.offer.title}' mentoring session",
        )
        db.add(tx)
        db.flush()

        if not verify_wallet_ledger_invariant(db, booking.mentor_id):
            raise BusinessRuleError("Mentor wallet ledger consistency check failed.")

        create_notification(
            db,
            member_id=booking.learner_id,
            event_type="SESSION_COMPLETED",
            title="Session Completed — Rate Your Mentor",
            message=f"Your '{booking.offer.title}' session with {booking.mentor.name} is complete. Leave a 1–5 star rating!",
            related_id=booking.id,
        )
        create_notification(
            db,
            member_id=booking.mentor_id,
            event_type="CREDITS_EARNED",
            title="Credits Earned!",
            message=f"Completed '{booking.offer.title}' with {booking.learner.name}. +{booking.credits_cost} credits added to your wallet.",
            related_id=booking.id,
        )

        evaluate_and_unlock_achievements(db, booking.learner_id, commit=False)
        evaluate_and_unlock_achievements(db, booking.mentor_id, commit=False)

        db.commit()
        logger.info(
            "Booking %s completed: mentor=%s earned=%d credits",
            booking.id,
            booking.mentor_id,
            booking.credits_cost,
        )
        return _serialize_booking(_load_booking(db, booking.id), now_ist())
    except Exception:
        db.rollback()
        raise
