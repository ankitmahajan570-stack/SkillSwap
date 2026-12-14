import uuid

from sqlalchemy.orm import Session

from app.models import Member, Notification
from app.schemas import NotificationOut
from app.services.exceptions import ForbiddenError, NotFoundError


def create_notification(
    db: Session,
    member_id: str,
    event_type: str,
    title: str,
    message: str,
    related_id: str = "",
) -> Notification:
    notif = Notification(
        id=f"notif-{uuid.uuid4().hex[:12]}",
        member_id=member_id,
        event_type=event_type,
        title=title,
        message=message,
        related_id=related_id,
        is_read=False,
    )
    db.add(notif)
    return notif


def list_notifications(db: Session, member_id: str) -> list[NotificationOut]:
    member = db.query(Member).filter(Member.id == member_id).first()
    if not member:
        raise NotFoundError(f"Member '{member_id}' not found.")

    rows = (
        db.query(Notification)
        .filter(Notification.member_id == member_id)
        .order_by(Notification.created_at.desc(), Notification.id.desc())
        .limit(50)
        .all()
    )
    return [
        NotificationOut(
            id=r.id,
            member_id=r.member_id,
            event_type=r.event_type,
            title=r.title,
            message=r.message,
            related_id=r.related_id,
            is_read=r.is_read,
            created_at=r.created_at,
        )
        for r in rows
    ]


def mark_notification_read(
    db: Session, notification_id: str, member_id: str | None = None
) -> NotificationOut:
    notif = db.query(Notification).filter(Notification.id == notification_id).first()
    if not notif:
        raise NotFoundError(f"Notification '{notification_id}' not found.")
    if member_id and notif.member_id != member_id:
        raise ForbiddenError("Cannot modify another member's notification.")

    notif.is_read = True
    db.commit()
    db.refresh(notif)
    return NotificationOut(
        id=notif.id,
        member_id=notif.member_id,
        event_type=notif.event_type,
        title=notif.title,
        message=notif.message,
        related_id=notif.related_id,
        is_read=notif.is_read,
        created_at=notif.created_at,
    )


def mark_all_notifications_read(db: Session, member_id: str) -> dict:
    member = db.query(Member).filter(Member.id == member_id).first()
    if not member:
        raise NotFoundError(f"Member '{member_id}' not found.")

    updated = (
        db.query(Notification)
        .filter(Notification.member_id == member_id, Notification.is_read.is_(False))
        .update({"is_read": True})
    )
    db.commit()
    return {"member_id": member_id, "marked_read": int(updated)}
