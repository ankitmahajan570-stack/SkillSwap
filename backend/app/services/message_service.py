import uuid

from sqlalchemy.orm import Session

from app.models import Booking, Member, Message
from app.schemas import MessageOut, UnreadMessagesOut
from app.services.exceptions import ForbiddenError, NotFoundError


def _serialize_message(msg: Message, senders_map: dict[str, Member]) -> MessageOut:
    sender = senders_map.get(msg.sender_id)
    return MessageOut(
        id=msg.id,
        booking_id=msg.booking_id,
        sender_id=msg.sender_id,
        sender_name=sender.name if sender else "Member",
        sender_avatar_url=sender.avatar_url if sender else "",
        receiver_id=msg.receiver_id,
        content=msg.content,
        is_read=msg.is_read,
        created_at=msg.created_at,
    )


def get_booking_messages(
    db: Session, booking_id: str, viewer_id: str
) -> list[MessageOut]:
    booking = db.query(Booking).filter(Booking.id == booking_id).first()
    if not booking:
        raise NotFoundError(f"Booking '{booking_id}' not found.")

    if viewer_id not in (booking.learner_id, booking.mentor_id):
        raise ForbiddenError(
            "Only the learner and mentor of this booking can view its messages."
        )

    # Mark incoming messages addressed to viewer as read
    db.query(Message).filter(
        Message.booking_id == booking_id,
        Message.receiver_id == viewer_id,
        Message.is_read.is_(False),
    ).update({"is_read": True})
    db.commit()

    messages = (
        db.query(Message)
        .filter(Message.booking_id == booking_id)
        .order_by(Message.created_at.asc(), Message.id.asc())
        .all()
    )

    participants = (
        db.query(Member)
        .filter(Member.id.in_([booking.learner_id, booking.mentor_id]))
        .all()
    )
    senders_map = {m.id: m for m in participants}
    return [_serialize_message(m, senders_map) for m in messages]


def send_booking_message(
    db: Session, booking_id: str, sender_id: str, content: str
) -> MessageOut:
    booking = db.query(Booking).filter(Booking.id == booking_id).first()
    if not booking:
        raise NotFoundError(f"Booking '{booking_id}' not found.")

    if sender_id not in (booking.learner_id, booking.mentor_id):
        raise ForbiddenError(
            "Only the learner and mentor of this booking can exchange messages."
        )

    receiver_id = (
        booking.mentor_id if sender_id == booking.learner_id else booking.learner_id
    )

    msg = Message(
        id=f"msg-{uuid.uuid4().hex[:12]}",
        booking_id=booking_id,
        sender_id=sender_id,
        receiver_id=receiver_id,
        content=content.strip(),
        is_read=False,
    )
    db.add(msg)
    db.commit()
    db.refresh(msg)

    sender = db.query(Member).filter(Member.id == sender_id).first()
    senders_map = {sender_id: sender} if sender else {}
    return _serialize_message(msg, senders_map)


def get_unread_messages_summary(db: Session, member_id: str) -> UnreadMessagesOut:
    member = db.query(Member).filter(Member.id == member_id).first()
    if not member:
        raise NotFoundError(f"Member '{member_id}' not found.")

    unread_rows = (
        db.query(Message)
        .filter(Message.receiver_id == member_id, Message.is_read.is_(False))
        .all()
    )

    by_booking: dict[str, int] = {}
    for row in unread_rows:
        by_booking[row.booking_id] = by_booking.get(row.booking_id, 0) + 1

    return UnreadMessagesOut(
        member_id=member_id,
        total_unread=len(unread_rows),
        unread_by_booking=by_booking,
    )
