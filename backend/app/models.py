from datetime import datetime
from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    TypeDecorator,
    UniqueConstraint,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.utils.time_utils import IST, now_ist, to_ist


class ISTDateTime(TypeDecorator):
    """Stores datetimes normalized to Asia/Kolkata naive timestamps in SQLite and returns IST-aware datetimes."""

    impl = DateTime
    cache_ok = True

    def process_bind_param(self, value, dialect):
        if value is None:
            return None
        return to_ist(value).replace(tzinfo=None)

    def process_result_value(self, value, dialect):
        if value is None:
            return None
        if value.tzinfo is None:
            return value.replace(tzinfo=IST)
        return value.astimezone(IST)


class TimestampMixin:
    created_at: Mapped[datetime] = mapped_column(
        ISTDateTime, default=now_ist, nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        ISTDateTime, default=now_ist, onupdate=now_ist, nullable=False
    )


class Member(TimestampMixin, Base):
    __tablename__ = "members"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    department: Mapped[str] = mapped_column(String(120), nullable=False)
    year_of_study: Mapped[str] = mapped_column(String(50), nullable=False)
    bio: Mapped[str] = mapped_column(Text, nullable=False, default="")
    avatar_url: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    teaching_experience: Mapped[str] = mapped_column(
        String(160), nullable=False, default="Peer Mentor · Campus Workshop Lead"
    )
    email: Mapped[str | None] = mapped_column(
        String(160), unique=True, nullable=True, index=True
    )
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    role: Mapped[str] = mapped_column(String(32), nullable=False, default="student")

    wallet: Mapped["Wallet"] = relationship(
        "Wallet", back_populates="member", uselist=False, cascade="all, delete-orphan"
    )
    offers: Mapped[list["Offer"]] = relationship(
        "Offer", back_populates="mentor", cascade="all, delete-orphan"
    )
    learner_bookings: Mapped[list["Booking"]] = relationship(
        "Booking",
        foreign_keys="Booking.learner_id",
        back_populates="learner",
    )
    mentor_bookings: Mapped[list["Booking"]] = relationship(
        "Booking",
        foreign_keys="Booking.mentor_id",
        back_populates="mentor",
    )
    transactions: Mapped[list["Transaction"]] = relationship(
        "Transaction", back_populates="member", cascade="all, delete-orphan"
    )
    notifications: Mapped[list["Notification"]] = relationship(
        "Notification", back_populates="member", cascade="all, delete-orphan"
    )
    member_achievements: Mapped[list["MemberAchievement"]] = relationship(
        "MemberAchievement", back_populates="member", cascade="all, delete-orphan"
    )
    interests: Mapped[list["MemberInterest"]] = relationship(
        "MemberInterest", back_populates="member", cascade="all, delete-orphan"
    )


class Wallet(TimestampMixin, Base):
    __tablename__ = "wallets"
    __table_args__ = (
        CheckConstraint("balance >= 0", name="ck_wallet_non_negative_balance"),
        CheckConstraint("starting_credits >= 0", name="ck_wallet_non_negative_start"),
    )

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    member_id: Mapped[str] = mapped_column(
        String(64),
        ForeignKey("members.id", ondelete="CASCADE"),
        unique=True,
        nullable=False,
        index=True,
    )
    starting_credits: Mapped[int] = mapped_column(Integer, nullable=False, default=10)
    balance: Mapped[int] = mapped_column(Integer, nullable=False, default=10)

    member: Mapped["Member"] = relationship("Member", back_populates="wallet")


class Offer(TimestampMixin, Base):
    __tablename__ = "offers"
    __table_args__ = (
        CheckConstraint("duration_minutes IN (30, 60)", name="ck_offer_duration"),
        CheckConstraint("credit_cost >= 1 AND credit_cost <= 5", name="ck_offer_credit_cost"),
        CheckConstraint("level IN ('Beginner', 'Intermediate', 'Advanced')", name="ck_offer_level"),
    )

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    mentor_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("members.id", ondelete="CASCADE"), nullable=False, index=True
    )
    title: Mapped[str] = mapped_column(String(160), nullable=False, index=True)
    category: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    level: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    duration_minutes: Mapped[int] = mapped_column(Integer, nullable=False)
    credit_cost: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    average_rating: Mapped[float] = mapped_column(Float, nullable=False, default=0.0, index=True)
    rating_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    image_url: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    learning_outcomes: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    mentor_experience_level: Mapped[str] = mapped_column(
        String(80), nullable=False, default="Peer Mentor"
    )

    mentor: Mapped["Member"] = relationship("Member", back_populates="offers")
    slots: Mapped[list["TimeSlot"]] = relationship(
        "TimeSlot", back_populates="offer", cascade="all, delete-orphan", order_by="TimeSlot.start_time"
    )
    bookings: Mapped[list["Booking"]] = relationship("Booking", back_populates="offer")
    ratings: Mapped[list["Rating"]] = relationship("Rating", back_populates="offer")


class TimeSlot(TimestampMixin, Base):
    __tablename__ = "time_slots"
    __table_args__ = (
        UniqueConstraint("offer_id", "start_time", name="uq_slot_offer_start"),
    )

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    offer_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("offers.id", ondelete="CASCADE"), nullable=False, index=True
    )
    start_time: Mapped[datetime] = mapped_column(ISTDateTime, nullable=False, index=True)
    end_time: Mapped[datetime] = mapped_column(ISTDateTime, nullable=False)
    is_booked: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, index=True)

    offer: Mapped["Offer"] = relationship("Offer", back_populates="slots")
    bookings: Mapped[list["Booking"]] = relationship("Booking", back_populates="slot")


class Booking(TimestampMixin, Base):
    __tablename__ = "bookings"
    __table_args__ = (
        CheckConstraint("status IN ('BOOKED', 'COMPLETED', 'CANCELLED')", name="ck_booking_status"),
        CheckConstraint("credits_cost >= 1 AND credits_cost <= 5", name="ck_booking_cost"),
        CheckConstraint("refund_amount >= 0", name="ck_booking_refund"),
        Index(
            "uq_bookings_active_slot",
            "slot_id",
            unique=True,
            sqlite_where=text("status = 'BOOKED'"),
        ),
    )

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    offer_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("offers.id", ondelete="CASCADE"), nullable=False, index=True
    )
    slot_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("time_slots.id", ondelete="CASCADE"), nullable=False, index=True
    )
    learner_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("members.id", ondelete="CASCADE"), nullable=False, index=True
    )
    mentor_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("members.id", ondelete="CASCADE"), nullable=False, index=True
    )
    credits_cost: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="BOOKED", index=True)
    refund_amount: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    cancelled_at: Mapped[datetime | None] = mapped_column(ISTDateTime, nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(ISTDateTime, nullable=True)

    offer: Mapped["Offer"] = relationship("Offer", back_populates="bookings")
    slot: Mapped["TimeSlot"] = relationship("TimeSlot", back_populates="bookings")
    learner: Mapped["Member"] = relationship(
        "Member", foreign_keys=[learner_id], back_populates="learner_bookings"
    )
    mentor: Mapped["Member"] = relationship(
        "Member", foreign_keys=[mentor_id], back_populates="mentor_bookings"
    )
    rating: Mapped["Rating | None"] = relationship(
        "Rating", back_populates="booking", uselist=False
    )
    transactions: Mapped[list["Transaction"]] = relationship(
        "Transaction", back_populates="booking"
    )
    messages: Mapped[list["Message"]] = relationship(
        "Message", back_populates="booking", cascade="all, delete-orphan"
    )


class Transaction(TimestampMixin, Base):
    __tablename__ = "transactions"
    __table_args__ = (
        CheckConstraint(
            "transaction_type IN ('BOOKING', 'REFUND', 'EARNING')",
            name="ck_transaction_type",
        ),
        UniqueConstraint(
            "member_id",
            "booking_id",
            "transaction_type",
            name="uq_tx_member_booking_type",
        ),
    )

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    member_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("members.id", ondelete="CASCADE"), nullable=False, index=True
    )
    booking_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("bookings.id", ondelete="CASCADE"), nullable=False, index=True
    )
    transaction_type: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    amount: Mapped[int] = mapped_column(Integer, nullable=False)
    description: Mapped[str] = mapped_column(String(255), nullable=False)

    member: Mapped["Member"] = relationship("Member", back_populates="transactions")
    booking: Mapped["Booking"] = relationship("Booking", back_populates="transactions")


class Rating(TimestampMixin, Base):
    __tablename__ = "ratings"
    __table_args__ = (
        CheckConstraint("stars >= 1 AND stars <= 5", name="ck_rating_stars"),
    )

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    booking_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("bookings.id", ondelete="CASCADE"), unique=True, nullable=False, index=True
    )
    offer_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("offers.id", ondelete="CASCADE"), nullable=False, index=True
    )
    mentor_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("members.id", ondelete="CASCADE"), nullable=False, index=True
    )
    learner_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("members.id", ondelete="CASCADE"), nullable=False, index=True
    )
    stars: Mapped[int] = mapped_column(Integer, nullable=False)
    comment: Mapped[str] = mapped_column(Text, nullable=False, default="")

    booking: Mapped["Booking"] = relationship("Booking", back_populates="rating")
    offer: Mapped["Offer"] = relationship("Offer", back_populates="ratings")


class Notification(TimestampMixin, Base):
    __tablename__ = "notifications"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    member_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("members.id", ondelete="CASCADE"), nullable=False, index=True
    )
    event_type: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    related_id: Mapped[str] = mapped_column(String(64), nullable=False, default="")
    is_read: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, index=True)

    member: Mapped["Member"] = relationship("Member", back_populates="notifications")


class Message(TimestampMixin, Base):
    __tablename__ = "messages"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    booking_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("bookings.id", ondelete="CASCADE"), nullable=False, index=True
    )
    sender_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("members.id", ondelete="CASCADE"), nullable=False, index=True
    )
    receiver_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("members.id", ondelete="CASCADE"), nullable=False, index=True
    )
    content: Mapped[str] = mapped_column(Text, nullable=False)
    is_read: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, index=True)

    booking: Mapped["Booking"] = relationship("Booking", back_populates="messages")


class Achievement(TimestampMixin, Base):
    __tablename__ = "achievements"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    code: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(120), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    icon: Mapped[str] = mapped_column(String(40), nullable=False, default="Award")
    target_value: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    metric_key: Mapped[str] = mapped_column(String(64), nullable=False)


class MemberAchievement(TimestampMixin, Base):
    __tablename__ = "member_achievements"
    __table_args__ = (
        UniqueConstraint("member_id", "achievement_id", name="uq_member_achievement"),
    )

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    member_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("members.id", ondelete="CASCADE"), nullable=False, index=True
    )
    achievement_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("achievements.id", ondelete="CASCADE"), nullable=False, index=True
    )
    unlocked_at: Mapped[datetime] = mapped_column(ISTDateTime, default=now_ist, nullable=False)

    member: Mapped["Member"] = relationship("Member", back_populates="member_achievements")
    achievement: Mapped["Achievement"] = relationship("Achievement")


class MemberInterest(TimestampMixin, Base):
    __tablename__ = "member_interests"
    __table_args__ = (
        UniqueConstraint("member_id", "category", name="uq_member_interest_cat"),
    )

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    member_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("members.id", ondelete="CASCADE"), nullable=False, index=True
    )
    category: Mapped[str] = mapped_column(String(80), nullable=False, index=True)

    member: Mapped["Member"] = relationship("Member", back_populates="interests")
