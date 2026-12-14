import json
import logging
import uuid
from datetime import timedelta
from typing import Optional

from sqlalchemy import func, or_
from sqlalchemy.orm import Session, joinedload

from app.categories_data import (
    CATEGORIES_CATALOG,
    CATEGORY_BY_NAME,
    resolve_category_name,
)
from app.models import Booking, Member, Offer, Rating, TimeSlot
from app.schemas import (
    CategoryOut,
    OfferCreateRequest,
    OfferOut,
    OfferUpdateRequest,
    SlotAddRequest,
    TimeSlotOut,
)
from app.services.exceptions import (
    BusinessRuleError,
    ConflictError,
    ForbiddenError,
    NotFoundError,
)
from app.utils.time_utils import now_ist, parse_ist_iso

logger = logging.getLogger("skillswap")


def _parse_outcomes(raw: Optional[str]) -> list[str]:
    if not raw:
        return []
    try:
        parsed = json.loads(raw)
        if isinstance(parsed, list):
            return [str(x).strip() for x in parsed if str(x).strip()]
    except Exception:
        pass
    return []


def _serialize_slot(slot: TimeSlot, current_time) -> TimeSlotOut:
    is_past = slot.start_time <= current_time
    is_available = (not slot.is_booked) and (not is_past)
    return TimeSlotOut(
        id=slot.id,
        offer_id=slot.offer_id,
        start_time=slot.start_time,
        end_time=slot.end_time,
        is_booked=slot.is_booked,
        is_past=is_past,
        is_available=is_available,
    )


def _serialize_offer(offer: Offer, current_time) -> OfferOut:
    slots_out = [_serialize_slot(s, current_time) for s in offer.slots]
    open_slots = [s for s in slots_out if s.is_available]
    fallback_image = CATEGORY_BY_NAME.get(offer.category, {}).get("image_url", "")
    image_url = offer.image_url.strip() if offer.image_url else ""
    if not image_url:
        image_url = fallback_image

    outcomes = _parse_outcomes(offer.learning_outcomes)
    exp_level = (
        offer.mentor_experience_level.strip()
        if offer.mentor_experience_level
        else (offer.mentor.teaching_experience if offer.mentor else "Peer Mentor")
    )

    return OfferOut(
        id=offer.id,
        mentor_id=offer.mentor_id,
        mentor_name=offer.mentor.name,
        mentor_department=offer.mentor.department,
        mentor_avatar_url=offer.mentor.avatar_url,
        mentor_experience_level=exp_level or "Peer Mentor",
        title=offer.title,
        category=offer.category,
        description=offer.description,
        level=offer.level,
        duration_minutes=offer.duration_minutes,
        credit_cost=offer.credit_cost,
        average_rating=round(float(offer.average_rating), 2),
        rating_count=offer.rating_count,
        open_slots_count=len(open_slots),
        is_fully_booked=len(open_slots) == 0,
        image_url=image_url,
        learning_outcomes=outcomes,
        next_available_slot=open_slots[0].start_time if open_slots else None,
        available_slots=slots_out,
        created_at=offer.created_at,
    )


def get_categories_with_counts(db: Session) -> list[CategoryOut]:
    rows = db.query(Offer.category, func.count(Offer.id)).group_by(Offer.category).all()
    counts = {cat: int(cnt) for cat, cnt in rows}
    return [
        CategoryOut(
            slug=cat["slug"],
            name=cat["name"],
            description=cat["description"],
            icon=cat["icon"],
            image_url=cat["image_url"],
            offer_count=counts.get(cat["name"], 0),
        )
        for cat in CATEGORIES_CATALOG
    ]


def list_offers(
    db: Session,
    search: Optional[str] = None,
    category: Optional[str] = None,
    level: Optional[str] = None,
    mentor_id: Optional[str] = None,
    min_credits: Optional[int] = None,
    max_credits: Optional[int] = None,
    min_rating: Optional[float] = None,
    available_only: bool = False,
    sort_by: Optional[str] = None,
    sort_order: str = "asc",
) -> list[OfferOut]:
    query = (
        db.query(Offer)
        .join(Member, Offer.mentor_id == Member.id)
        .options(joinedload(Offer.mentor), joinedload(Offer.slots))
    )

    if search and search.strip():
        tokens = [tok.strip() for tok in search.strip().split() if tok.strip()]
        for tok in tokens:
            term = f"%{tok}%"
            query = query.filter(
                or_(
                    Offer.title.ilike(term),
                    Offer.description.ilike(term),
                    Offer.category.ilike(term),
                    Member.name.ilike(term),
                )
            )

    if category and category.strip() and category.strip().lower() != "all":
        resolved_cat = resolve_category_name(category.strip())
        query = query.filter(Offer.category == resolved_cat)

    if level and level.strip() and level.strip().lower() != "all":
        query = query.filter(Offer.level == level.strip())

    if mentor_id and mentor_id.strip():
        query = query.filter(Offer.mentor_id == mentor_id.strip())

    if min_credits is not None:
        query = query.filter(Offer.credit_cost >= min_credits)

    if max_credits is not None:
        query = query.filter(Offer.credit_cost <= max_credits)

    if min_rating is not None and min_rating > 0:
        query = query.filter(Offer.average_rating >= min_rating)

    order_desc = sort_order.lower() == "desc"
    if sort_by == "credit_cost":
        query = query.order_by(
            Offer.credit_cost.desc() if order_desc else Offer.credit_cost.asc(),
            Offer.created_at.desc(),
        )
    elif sort_by == "average_rating":
        query = query.order_by(
            Offer.average_rating.desc() if order_desc else Offer.average_rating.asc(),
            Offer.rating_count.desc(),
            Offer.created_at.desc(),
        )
    elif sort_by == "title":
        query = query.order_by(
            func.lower(Offer.title).desc() if order_desc else func.lower(Offer.title).asc(),
            Offer.created_at.desc(),
        )
    elif sort_by == "mentor_name":
        query = query.order_by(
            func.lower(Member.name).desc() if order_desc else func.lower(Member.name).asc(),
            func.lower(Offer.title).asc(),
        )
    else:
        query = query.order_by(Offer.created_at.desc())

    offers = query.all()
    current_time = now_ist()
    serialized = [_serialize_offer(o, current_time) for o in offers]

    if available_only:
        serialized = [o for o in serialized if o.open_slots_count > 0]

    if sort_by == "open_slots":
        serialized.sort(key=lambda o: o.open_slots_count, reverse=order_desc)
    elif sort_by == "experience":
        taught_rows = (
            db.query(Booking.mentor_id, func.count(Booking.id))
            .filter(Booking.status == "COMPLETED")
            .group_by(Booking.mentor_id)
            .all()
        )
        taught_counts = {mid: int(cnt) for mid, cnt in taught_rows}

        rating_rows = (
            db.query(Rating.mentor_id, func.count(Rating.id))
            .group_by(Rating.mentor_id)
            .all()
        )
        mentor_rating_counts = {mid: int(cnt) for mid, cnt in rating_rows}

        serialized.sort(
            key=lambda o: (
                taught_counts.get(o.mentor_id, 0),
                mentor_rating_counts.get(o.mentor_id, 0),
                o.average_rating,
                o.open_slots_count,
            ),
            reverse=order_desc,
        )

    return serialized


def get_offer(db: Session, offer_id: str) -> OfferOut:
    offer = (
        db.query(Offer)
        .options(joinedload(Offer.mentor), joinedload(Offer.slots))
        .filter(Offer.id == offer_id)
        .first()
    )
    if not offer:
        raise NotFoundError(f"Offer '{offer_id}' not found.")
    return _serialize_offer(offer, now_ist())


def get_similar_offers(db: Session, offer_id: str, limit: int = 4) -> list[OfferOut]:
    target = db.query(Offer).filter(Offer.id == offer_id).first()
    if not target:
        raise NotFoundError(f"Offer '{offer_id}' not found.")

    candidates = (
        db.query(Offer)
        .options(joinedload(Offer.mentor), joinedload(Offer.slots))
        .filter(Offer.id != offer_id)
        .all()
    )
    current_time = now_ist()
    scored: list[tuple[tuple, OfferOut]] = []
    for cand in candidates:
        out = _serialize_offer(cand, current_time)
        same_cat = 1 if cand.category == target.category else 0
        same_level = 1 if cand.level == target.level else 0
        has_slots = 1 if out.open_slots_count > 0 else 0
        scored.append(((same_cat, has_slots, same_level, out.average_rating, out.open_slots_count), out))

    scored.sort(key=lambda item: item[0], reverse=True)
    return [item[1] for item in scored[:limit]]


def get_offer_slots(db: Session, offer_id: str) -> list[TimeSlotOut]:
    offer = (
        db.query(Offer)
        .options(joinedload(Offer.slots))
        .filter(Offer.id == offer_id)
        .first()
    )
    if not offer:
        raise NotFoundError(f"Offer '{offer_id}' not found.")
    current_time = now_ist()
    return [_serialize_slot(s, current_time) for s in offer.slots]


def create_offer(db: Session, payload: OfferCreateRequest) -> OfferOut:
    mentor = db.query(Member).filter(Member.id == payload.mentor_id).first()
    if not mentor:
        raise NotFoundError(f"Mentor '{payload.mentor_id}' not found.")

    if not payload.slot_start_times:
        raise BusinessRuleError("At least one valid future time slot is mandatory.")

    current_time = now_ist()
    parsed_starts = []
    seen_starts = set()

    for raw_ts in payload.slot_start_times:
        try:
            dt = parse_ist_iso(raw_ts)
        except ValueError as exc:
            raise BusinessRuleError(f"Invalid slot date/time format: '{raw_ts}'.") from exc

        if dt <= current_time:
            raise BusinessRuleError(
                "All offer time slots must be scheduled in the future (Asia/Kolkata)."
            )

        key = dt.isoformat()
        if key in seen_starts:
            raise BusinessRuleError("Duplicate time slots are not allowed in the same offer.")
        candidate_end = dt + timedelta(minutes=payload.duration_minutes)
        for existing_dt in parsed_starts:
            existing_end = existing_dt + timedelta(minutes=payload.duration_minutes)
            if existing_dt < candidate_end and existing_end > dt:
                raise BusinessRuleError(
                    "Time slots within the same skill offer cannot overlap."
                )
        seen_starts.add(key)
        parsed_starts.append(dt)

    resolved_image = payload.image_url.strip() if payload.image_url else ""
    if not resolved_image:
        resolved_image = CATEGORY_BY_NAME.get(payload.category, {}).get("image_url", "")

    cleaned_outcomes = [o.strip() for o in payload.learning_outcomes if o.strip()][:6]
    if not cleaned_outcomes:
        cleaned_outcomes = [
            f"Understand core {payload.title} workflows and practical mental models",
            f"Apply {payload.level.lower()} techniques on real campus or portfolio tasks",
            "Leave with clear next steps and peer mentor feedback",
        ]

    exp_level = (
        payload.mentor_experience_level.strip()
        if payload.mentor_experience_level and payload.mentor_experience_level.strip()
        else (mentor.teaching_experience or "Peer Mentor")
    )

    offer = Offer(
        id=f"off-{uuid.uuid4().hex[:10]}",
        mentor_id=mentor.id,
        title=payload.title,
        category=payload.category,
        description=payload.description,
        level=payload.level,
        duration_minutes=payload.duration_minutes,
        credit_cost=payload.credit_cost,
        average_rating=0.0,
        rating_count=0,
        image_url=resolved_image,
        learning_outcomes=json.dumps(cleaned_outcomes),
        mentor_experience_level=exp_level[:80],
    )
    db.add(offer)
    db.flush()

    for start_dt in sorted(parsed_starts):
        end_dt = start_dt + timedelta(minutes=payload.duration_minutes)
        slot = TimeSlot(
            id=f"slot-{uuid.uuid4().hex[:10]}",
            offer_id=offer.id,
            start_time=start_dt,
            end_time=end_dt,
            is_booked=False,
        )
        db.add(slot)

    db.commit()
    logger.info("Created offer '%s' (%s) for mentor %s.", offer.id, offer.title, mentor.id)
    return get_offer(db, offer.id)


def update_offer(db: Session, offer_id: str, payload: OfferUpdateRequest) -> OfferOut:
    offer = db.query(Offer).filter(Offer.id == offer_id).first()
    if not offer:
        raise NotFoundError(f"Offer '{offer_id}' not found.")
    if offer.mentor_id != payload.mentor_id:
        raise ForbiddenError("Only the mentor who created this offer can edit it.")

    old_default_img = CATEGORY_BY_NAME.get(offer.category, {}).get("image_url", "")

    if payload.title is not None:
        offer.title = payload.title
    if payload.description is not None:
        offer.description = payload.description
    if payload.category is not None and payload.category != offer.category:
        offer.category = payload.category
        if not offer.image_url or offer.image_url == old_default_img:
            offer.image_url = CATEGORY_BY_NAME.get(payload.category, {}).get("image_url", "")
    if payload.level is not None:
        offer.level = payload.level
    if payload.credit_cost is not None:
        offer.credit_cost = payload.credit_cost
    if payload.learning_outcomes is not None:
        cleaned = [o.strip() for o in payload.learning_outcomes if o.strip()][:6]
        offer.learning_outcomes = json.dumps(cleaned)

    offer.updated_at = now_ist()
    db.commit()
    logger.info("Updated offer '%s' by mentor %s.", offer.id, payload.mentor_id)
    return get_offer(db, offer.id)


def delete_offer(db: Session, offer_id: str, mentor_id: str) -> dict:
    offer = db.query(Offer).filter(Offer.id == offer_id).first()
    if not offer:
        raise NotFoundError(f"Offer '{offer_id}' not found.")
    if offer.mentor_id != mentor_id:
        raise ForbiddenError("Only the mentor who created this offer can delete it.")

    has_bookings = db.query(Booking).filter(Booking.offer_id == offer_id).count() > 0
    if has_bookings:
        raise ConflictError(
            "Offers with existing booking history cannot be deleted. Remove open time slots instead."
        )

    title = offer.title
    db.delete(offer)
    db.commit()
    logger.info("Deleted offer '%s' (%s) by mentor %s.", offer_id, title, mentor_id)
    return {"deleted": True, "offer_id": offer_id}


def add_offer_slots(db: Session, offer_id: str, payload: SlotAddRequest) -> OfferOut:
    offer = (
        db.query(Offer)
        .options(joinedload(Offer.slots))
        .filter(Offer.id == offer_id)
        .first()
    )
    if not offer:
        raise NotFoundError(f"Offer '{offer_id}' not found.")
    if offer.mentor_id != payload.mentor_id:
        raise ForbiddenError("Only the mentor who owns this offer can add time slots.")

    current_time = now_ist()
    existing_starts = {s.start_time.isoformat() for s in offer.slots}
    parsed_starts = []
    seen_new = set()

    for raw_ts in payload.slot_start_times:
        try:
            dt = parse_ist_iso(raw_ts)
        except ValueError as exc:
            raise BusinessRuleError(f"Invalid slot date/time format: '{raw_ts}'.") from exc

        if dt <= current_time:
            raise BusinessRuleError(
                "New time slots must be scheduled in the future (Asia/Kolkata)."
            )

        iso_key = dt.isoformat()
        if iso_key in existing_starts or iso_key in seen_new:
            raise ConflictError("A time slot at this exact start time already exists for this offer.")
        candidate_end = dt + timedelta(minutes=offer.duration_minutes)
        for existing_slot in offer.slots:
            if existing_slot.start_time < candidate_end and existing_slot.end_time > dt:
                raise ConflictError(
                    "This slot overlaps an existing time slot on this offer."
                )
        for queued_dt in parsed_starts:
            queued_end = queued_dt + timedelta(minutes=offer.duration_minutes)
            if queued_dt < candidate_end and queued_end > dt:
                raise BusinessRuleError(
                    "New time slots cannot overlap each other."
                )
        seen_new.add(iso_key)
        parsed_starts.append(dt)

    for start_dt in sorted(parsed_starts):
        end_dt = start_dt + timedelta(minutes=offer.duration_minutes)
        slot = TimeSlot(
            id=f"slot-{uuid.uuid4().hex[:10]}",
            offer_id=offer.id,
            start_time=start_dt,
            end_time=end_dt,
            is_booked=False,
        )
        db.add(slot)

    offer.updated_at = current_time
    db.commit()
    logger.info("Added %d slot(s) to offer '%s'.", len(parsed_starts), offer.id)
    return get_offer(db, offer.id)


def delete_offer_slot(db: Session, offer_id: str, slot_id: str, mentor_id: str) -> OfferOut:
    offer = db.query(Offer).filter(Offer.id == offer_id).first()
    if not offer:
        raise NotFoundError(f"Offer '{offer_id}' not found.")
    if offer.mentor_id != mentor_id:
        raise ForbiddenError("Only the mentor who owns this offer can remove slots.")

    slot = (
        db.query(TimeSlot)
        .filter(TimeSlot.id == slot_id, TimeSlot.offer_id == offer_id)
        .first()
    )
    if not slot:
        raise NotFoundError(f"Time slot '{slot_id}' not found for offer '{offer_id}'.")

    has_booking = (
        slot.is_booked
        or db.query(Booking).filter(Booking.slot_id == slot_id).count() > 0
    )
    if has_booking:
        raise ConflictError("Booked or historical time slots cannot be removed.")

    db.delete(slot)
    offer.updated_at = now_ist()
    db.commit()
    logger.info("Removed slot '%s' from offer '%s'.", slot_id, offer_id)
    return get_offer(db, offer_id)

