from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, Field, field_validator

from app.categories_data import VALID_CATEGORY_NAMES, resolve_category_name


VALID_CATEGORIES = VALID_CATEGORY_NAMES
VALID_LEVELS = ["Beginner", "Intermediate", "Advanced"]


class CategoryOut(BaseModel):
    slug: str
    name: str
    description: str
    icon: str
    image_url: str
    offer_count: int = 0


class MemberOut(BaseModel):
    id: str
    name: str
    department: str
    year_of_study: str
    bio: str
    avatar_url: str
    teaching_experience: str = "Peer Mentor · Campus Workshop Lead"
    wallet_balance: int
    starting_credits: int
    offers_count: int = 0
    active_bookings_count: int = 0
    completed_sessions_count: int = 0

    model_config = {"from_attributes": True}


class AuthMemberOut(MemberOut):
    email: str = ""
    role: str = "student"


class RegisterRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: str = Field(..., min_length=5, max_length=160)
    password: str = Field(..., min_length=8, max_length=128)
    department: str = Field(..., min_length=2, max_length=120)
    year_of_study: str = Field(..., min_length=2, max_length=50)
    bio: str = Field(default="", max_length=500)
    teaching_experience: str = Field(default="Peer Mentor · Campus Community", max_length=160)

    @field_validator("name", "department", "year_of_study")
    @classmethod
    def required_non_blank(cls, v: str) -> str:
        s = v.strip()
        if not s:
            raise ValueError("Field cannot be empty.")
        return s

    @field_validator("email")
    @classmethod
    def validate_email_format(cls, v: str) -> str:
        s = v.strip().lower()
        if "@" not in s or "." not in s.split("@")[-1] or len(s) < 5 or " " in s:
            raise ValueError("Please provide a valid email address.")
        return s


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=160)
    password: str = Field(..., min_length=1, max_length=128)


class DemoSessionRequest(BaseModel):
    member_id: str = Field(..., min_length=1, max_length=64)


class ProfileUpdateRequest(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=100)
    department: Optional[str] = Field(None, min_length=2, max_length=120)
    year_of_study: Optional[str] = Field(None, min_length=2, max_length=50)
    bio: Optional[str] = Field(None, max_length=500)
    teaching_experience: Optional[str] = Field(None, max_length=160)


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    member: AuthMemberOut


class TimeSlotOut(BaseModel):
    id: str
    offer_id: str
    start_time: datetime
    end_time: datetime
    is_booked: bool
    is_past: bool = False
    is_available: bool = True

    model_config = {"from_attributes": True}


class OfferOut(BaseModel):
    id: str
    mentor_id: str
    mentor_name: str
    mentor_department: str
    mentor_avatar_url: str
    mentor_experience_level: str = "Peer Mentor"
    title: str
    category: str
    description: str
    level: str
    duration_minutes: int
    credit_cost: int
    average_rating: float
    rating_count: int
    open_slots_count: int
    is_fully_booked: bool
    image_url: str = ""
    learning_outcomes: list[str] = []
    next_available_slot: Optional[datetime] = None
    available_slots: list[TimeSlotOut] = []
    created_at: datetime

    model_config = {"from_attributes": True}


class OfferCreateRequest(BaseModel):
    mentor_id: str = Field(..., min_length=1)
    title: str = Field(..., min_length=1, max_length=160)
    category: str = Field(..., min_length=1, max_length=80)
    description: str = Field(..., min_length=1, max_length=2000)
    level: Literal["Beginner", "Intermediate", "Advanced"]
    duration_minutes: int
    credit_cost: int
    slot_start_times: list[str] = Field(..., min_length=1)
    learning_outcomes: list[str] = Field(default_factory=list)
    image_url: str = Field(default="", max_length=255)
    mentor_experience_level: str = Field(default="Peer Mentor", max_length=80)

    @field_validator("title", "description")
    @classmethod
    def must_not_be_blank(cls, v: str) -> str:
        stripped = v.strip()
        if not stripped:
            raise ValueError("Field cannot be empty or whitespace.")
        return stripped

    @field_validator("category")
    @classmethod
    def validate_category(cls, v: str) -> str:
        resolved = resolve_category_name(v)
        if resolved not in VALID_CATEGORIES:
            raise ValueError(
                f"Invalid category '{v}'. Must be one of the 20 SkillSwap categories."
            )
        return resolved

    @field_validator("duration_minutes")
    @classmethod
    def validate_duration(cls, v: int) -> int:
        if v not in (30, 60):
            raise ValueError("Duration must be either 30 or 60 minutes.")
        return v

    @field_validator("credit_cost")
    @classmethod
    def validate_credit_cost(cls, v: int) -> int:
        if v < 1 or v > 5:
            raise ValueError("Credit cost must be between 1 and 5.")
        return v


class OfferUpdateRequest(BaseModel):
    mentor_id: str = Field(..., min_length=1)
    title: Optional[str] = Field(None, min_length=1, max_length=160)
    category: Optional[str] = Field(None, min_length=1, max_length=80)
    description: Optional[str] = Field(None, min_length=1, max_length=2000)
    level: Optional[Literal["Beginner", "Intermediate", "Advanced"]] = None
    credit_cost: Optional[int] = None
    learning_outcomes: Optional[list[str]] = None

    @field_validator("title", "description")
    @classmethod
    def update_must_not_be_blank(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        stripped = v.strip()
        if not stripped:
            raise ValueError("Field cannot be empty or whitespace.")
        return stripped

    @field_validator("category")
    @classmethod
    def update_validate_category(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        resolved = resolve_category_name(v)
        if resolved not in VALID_CATEGORIES:
            raise ValueError(
                f"Invalid category '{v}'. Must be one of the 20 SkillSwap categories."
            )
        return resolved

    @field_validator("credit_cost")
    @classmethod
    def update_validate_credit_cost(cls, v: Optional[int]) -> Optional[int]:
        if v is None:
            return None
        if v < 1 or v > 5:
            raise ValueError("Credit cost must be between 1 and 5.")
        return v


class SlotAddRequest(BaseModel):
    mentor_id: str = Field(..., min_length=1)
    slot_start_times: list[str] = Field(..., min_length=1)


class BookingCreateRequest(BaseModel):
    learner_id: str = Field(..., min_length=1)
    offer_id: str = Field(..., min_length=1)
    slot_id: str = Field(..., min_length=1)


class BookingCancelRequest(BaseModel):
    member_id: Optional[str] = None


class BookingCompleteRequest(BaseModel):
    mentor_id: str = Field(..., min_length=1)


class RatingCreateRequest(BaseModel):
    learner_id: str = Field(..., min_length=1)
    stars: int = Field(..., ge=1, le=5)
    comment: str = Field(default="", max_length=500)


class RatingOut(BaseModel):
    id: str
    booking_id: str
    offer_id: str
    mentor_id: str
    learner_id: str
    learner_name: str
    stars: int
    comment: str
    created_at: datetime


class RatingDistributionBucket(BaseModel):
    stars: int
    count: int


class OfferReviewsSummaryOut(BaseModel):
    offer_id: str
    average_rating: float
    total_reviews: int
    distribution: list[RatingDistributionBucket]
    reviews: list[RatingOut]


class BookingOut(BaseModel):
    id: str
    offer_id: str
    slot_id: str
    skill_title: str
    category: str
    level: str
    mentor_id: str
    mentor_name: str
    mentor_avatar_url: str
    learner_id: str
    learner_name: str
    learner_avatar_url: str
    learner_department: str = ""
    learner_year: str = ""
    start_time: datetime
    end_time: datetime
    duration_minutes: int
    credits_cost: int
    status: str
    refund_amount: int
    cancelled_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    created_at: datetime
    can_cancel: bool = False
    estimated_refund: int = 0
    can_complete: bool = False
    can_rate: bool = False
    rating: Optional[RatingOut] = None


class TransactionOut(BaseModel):
    id: str
    member_id: str
    booking_id: str
    transaction_type: str
    amount: int
    description: str
    created_at: datetime


class WalletSummaryOut(BaseModel):
    member_id: str
    member_name: str
    starting_credits: int
    current_balance: int
    total_earned: int
    total_spent: int
    total_refunds: int
    ledger_sum: int
    is_ledger_consistent: bool
    transactions: list[TransactionOut]


class CommunityStatsOut(BaseModel):
    total_offers: int
    active_members: int
    completed_sessions: int
    total_bookings: int
    total_open_slots: int


class LeaderboardEntryOut(BaseModel):
    rank: int
    member_id: str
    member_name: str
    department: str
    year_of_study: str
    avatar_url: str
    completed_sessions_taught: int
    credits_earned: int
    offers_count: int
    average_rating: float
    total_ratings: int


class LearnerLeaderboardEntryOut(BaseModel):
    rank: int
    member_id: str
    member_name: str
    department: str
    year_of_study: str
    avatar_url: str
    completed_sessions_learned: int
    unique_skills_learned: int
    credits_spent: int


class RecommendationOut(BaseModel):
    offer: OfferOut
    reason: str


class CategoryMetricOut(BaseModel):
    category: str
    sessions: int
    credits: int


class MemberAnalyticsOut(BaseModel):
    member_id: str
    member_name: str
    sessions_attended: int
    sessions_completed: int
    skills_taught: int
    skills_learned_count: int
    sessions_booked_active: int
    credits_earned: int
    credits_spent: int
    credits_refunded: int
    current_balance: int
    category_activity: list[CategoryMetricOut]


class MentorProfileOut(BaseModel):
    member: MemberOut
    total_completed_sessions: int
    average_rating: float
    total_reviews: int
    offers: list[OfferOut]
    achievements: list["AchievementOut"]
    recent_reviews: list[RatingOut]


class AchievementOut(BaseModel):
    id: str
    code: str
    title: str
    description: str
    icon: str
    target_value: int
    progress_current: int
    progress_percent: int
    unlocked: bool
    unlocked_at: Optional[datetime] = None


class NotificationOut(BaseModel):
    id: str
    member_id: str
    event_type: str
    title: str
    message: str
    related_id: str
    is_read: bool
    created_at: datetime


class MessageCreateRequest(BaseModel):
    sender_id: str = Field(..., min_length=1)
    content: str = Field(..., min_length=1, max_length=1000)

    @field_validator("content")
    @classmethod
    def non_empty_content(cls, v: str) -> str:
        s = v.strip()
        if not s:
            raise ValueError("Message content cannot be empty.")
        return s


class MessageOut(BaseModel):
    id: str
    booking_id: str
    sender_id: str
    sender_name: str
    sender_avatar_url: str
    receiver_id: str
    content: str
    is_read: bool
    created_at: datetime


class UnreadMessagesOut(BaseModel):
    member_id: str
    total_unread: int
    unread_by_booking: dict[str, int]


class InterestsUpdateRequest(BaseModel):
    categories: list[str]

    @field_validator("categories")
    @classmethod
    def validate_categories(cls, items: list[str]) -> list[str]:
        cleaned = []
        for item in items:
            resolved = resolve_category_name(item)
            if resolved not in VALID_CATEGORIES:
                raise ValueError(f"Invalid category '{item}'.")
            if resolved not in cleaned:
                cleaned.append(resolved)
        return cleaned


class ErrorResponse(BaseModel):
    detail: str
    code: Optional[str] = None
