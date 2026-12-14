import base64
import hashlib
import hmac
import json
import logging
import os
import secrets
import time
import uuid
from typing import Optional

from fastapi import Depends, Header
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models import Booking, Member, Offer, Wallet
from app.schemas import (
    AuthMemberOut,
    AuthResponse,
    LoginRequest,
    ProfileUpdateRequest,
    RegisterRequest,
)
from app.services.exceptions import (
    BusinessRuleError,
    ConflictError,
    ForbiddenError,
    NotFoundError,
    UnauthorizedError,
)
from app.utils.time_utils import now_ist

logger = logging.getLogger("skillswap")

TOKEN_TTL_SECONDS = 60 * 60 * 24  # 24 hours
DEFAULT_AVATAR_URL = "/src/assets/images/avatar_ankit_1797238565194.jpg"
DEMO_MEMBER_IDS = {"mem-ankit", "mem-rahul", "mem-priya", "mem-aman", "mem-neha"}

# Runtime cryptographic fallback if SKILLSWAP_SECRET_KEY is not configured in env.
_RUNTIME_SECRET_BYTES = secrets.token_bytes(32)


def _get_signing_key() -> bytes:
    env_key = os.getenv("SKILLSWAP_SECRET_KEY", "").strip()
    if env_key:
        return env_key.encode("utf-8")
    return _RUNTIME_SECRET_BYTES


def is_demo_mode_enabled() -> bool:
    return os.getenv("SKILLSWAP_DEMO_MODE", "true").strip().lower() in {
        "1",
        "true",
        "yes",
        "on",
    }


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    derived = hashlib.scrypt(
        password.encode("utf-8"), salt=salt, n=16384, r=8, p=1, dklen=32
    )
    return f"scrypt${base64.b64encode(salt).decode('ascii')}${base64.b64encode(derived).decode('ascii')}"


def verify_password(password: str, stored_hash: str) -> bool:
    if not stored_hash or not stored_hash.startswith("scrypt$"):
        return False
    parts = stored_hash.split("$", 2)
    if len(parts) != 3:
        return False
    try:
        salt = base64.b64decode(parts[1].encode("ascii"))
        expected = base64.b64decode(parts[2].encode("ascii"))
    except Exception:
        return False
    derived = hashlib.scrypt(
        password.encode("utf-8"), salt=salt, n=16384, r=8, p=1, dklen=32
    )
    return hmac.compare_digest(derived, expected)


def _b64url_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64url_decode(val: str) -> bytes:
    padding = "=" * (-len(val) % 4)
    return base64.urlsafe_b64decode((val + padding).encode("ascii"))


def create_access_token(member: Member) -> str:
    now_ts = int(time.time())
    payload = {
        "sub": member.id,
        "role": member.role or "student",
        "iat": now_ts,
        "exp": now_ts + TOKEN_TTL_SECONDS,
    }
    payload_b64 = _b64url_encode(
        json.dumps(payload, separators=(",", ":"), sort_keys=True).encode("utf-8")
    )
    sig = hmac.new(
        _get_signing_key(), payload_b64.encode("ascii"), hashlib.sha256
    ).digest()
    return f"{payload_b64}.{_b64url_encode(sig)}"


def decode_access_token(token: str) -> dict:
    if not token or "." not in token:
        raise UnauthorizedError("Invalid authentication token.")
    parts = token.split(".", 1)
    if len(parts) != 2:
        raise UnauthorizedError("Invalid authentication token.")
    payload_b64, sig_b64 = parts

    expected_sig = hmac.new(
        _get_signing_key(), payload_b64.encode("ascii"), hashlib.sha256
    ).digest()
    try:
        provided_sig = _b64url_decode(sig_b64)
    except Exception as exc:
        raise UnauthorizedError("Malformed authentication token.") from exc

    if not hmac.compare_digest(expected_sig, provided_sig):
        raise UnauthorizedError("Invalid or tampered authentication token.")

    try:
        payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
    except Exception as exc:
        raise UnauthorizedError("Malformed token payload.") from exc

    exp = payload.get("exp")
    if not isinstance(exp, int) or exp < int(time.time()):
        raise UnauthorizedError("Session expired. Please sign in again.")

    if not isinstance(payload.get("sub"), str) or not payload["sub"]:
        raise UnauthorizedError("Invalid token subject.")
    return payload


def _serialize_auth_member(member: Member, db: Session) -> AuthMemberOut:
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
    return AuthMemberOut(
        id=member.id,
        name=member.name,
        email=member.email or "",
        role=member.role or "student",
        department=member.department,
        year_of_study=member.year_of_study,
        bio=member.bio,
        avatar_url=member.avatar_url or DEFAULT_AVATAR_URL,
        teaching_experience=member.teaching_experience,
        wallet_balance=member.wallet.balance if member.wallet else 0,
        starting_credits=member.wallet.starting_credits if member.wallet else 10,
        offers_count=offers_count,
        active_bookings_count=active_bookings_count,
        completed_sessions_count=completed_sessions_count,
    )


def get_current_member(
    authorization: Optional[str] = Header(default=None),
    db: Session = Depends(get_db),
) -> Member:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise UnauthorizedError("Authentication required. Please sign in.")
    token = authorization[7:].strip()
    payload = decode_access_token(token)
    member = (
        db.query(Member)
        .options(joinedload(Member.wallet))
        .filter(Member.id == payload["sub"])
        .first()
    )
    if not member:
        raise UnauthorizedError("Authenticated member account no longer exists.")
    return member


def register_member(db: Session, payload: RegisterRequest) -> AuthResponse:
    normalized_email = payload.email.strip().lower()
    existing = db.query(Member).filter(Member.email == normalized_email).first()
    if existing:
        raise ConflictError("An account with this email address already exists.")

    member_id = f"mem-{uuid.uuid4().hex[:10]}"
    avatar_pool = [
        "/src/assets/images/avatar_ankit_1797238565194.jpg",
        "/src/assets/images/avatar_rahul_1797238564873.jpg",
        "/src/assets/images/avatar_priya_1797238567286.jpg",
        "/src/assets/images/avatar_aman_1797238565171.jpg",
        "/src/assets/images/avatar_neha_1797238567304.jpg",
    ]
    chosen_avatar = avatar_pool[sum(ord(c) for c in normalized_email) % len(avatar_pool)]

    member = Member(
        id=member_id,
        name=payload.name.strip(),
        email=normalized_email,
        password_hash=hash_password(payload.password),
        role="student",  # Least-privilege server-assigned role
        department=payload.department.strip(),
        year_of_study=payload.year_of_study.strip(),
        bio=payload.bio.strip() or f"Peer learner & mentor in {payload.department.strip()}.",
        avatar_url=chosen_avatar,
        teaching_experience=payload.teaching_experience.strip()
        or "Peer Mentor · Campus Community",
    )
    wallet = Wallet(
        id=f"wal-{member_id.replace('mem-', '')}",
        member_id=member_id,
        starting_credits=10,
        balance=10,
    )
    db.add(member)
    db.add(wallet)
    db.commit()
    db.refresh(member)

    token = create_access_token(member)
    logger.info("Registered new student account %s (%s).", member.id, normalized_email)
    return AuthResponse(
        access_token=token,
        token_type="bearer",
        expires_in=TOKEN_TTL_SECONDS,
        member=_serialize_auth_member(member, db),
    )


def login_member(db: Session, payload: LoginRequest) -> AuthResponse:
    normalized_email = payload.email.strip().lower()
    member = (
        db.query(Member)
        .options(joinedload(Member.wallet))
        .filter(Member.email == normalized_email)
        .first()
    )
    if not member or not verify_password(payload.password, member.password_hash):
        raise UnauthorizedError("Invalid email or password.")

    token = create_access_token(member)
    logger.info("Authenticated member %s via email login.", member.id)
    return AuthResponse(
        access_token=token,
        token_type="bearer",
        expires_in=TOKEN_TTL_SECONDS,
        member=_serialize_auth_member(member, db),
    )


def start_demo_session(db: Session, member_id: str) -> AuthResponse:
    if not is_demo_mode_enabled():
        raise ForbiddenError("Demo quick-login is disabled in this environment.")
    if member_id not in DEMO_MEMBER_IDS:
        raise ForbiddenError("Demo quick-login is restricted to seeded demo accounts.")

    member = (
        db.query(Member)
        .options(joinedload(Member.wallet))
        .filter(Member.id == member_id)
        .first()
    )
    if not member:
        raise NotFoundError(f"Demo member '{member_id}' not found.")

    token = create_access_token(member)
    return AuthResponse(
        access_token=token,
        token_type="bearer",
        expires_in=TOKEN_TTL_SECONDS,
        member=_serialize_auth_member(member, db),
    )


def update_member_profile(
    db: Session, member: Member, payload: ProfileUpdateRequest
) -> AuthMemberOut:
    if payload.name is not None:
        cleaned = payload.name.strip()
        if not cleaned:
            raise BusinessRuleError("Name cannot be empty.")
        member.name = cleaned
    if payload.department is not None:
        cleaned = payload.department.strip()
        if not cleaned:
            raise BusinessRuleError("Department cannot be empty.")
        member.department = cleaned
    if payload.year_of_study is not None:
        cleaned = payload.year_of_study.strip()
        if not cleaned:
            raise BusinessRuleError("Year of study cannot be empty.")
        member.year_of_study = cleaned
    if payload.bio is not None:
        member.bio = payload.bio.strip()
    if payload.teaching_experience is not None:
        cleaned = payload.teaching_experience.strip()
        if cleaned:
            member.teaching_experience = cleaned

    member.updated_at = now_ist()
    db.commit()
    db.refresh(member)
    return _serialize_auth_member(member, db)
