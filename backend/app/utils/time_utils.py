from datetime import datetime
from zoneinfo import ZoneInfo

IST = ZoneInfo("Asia/Kolkata")


def now_ist() -> datetime:
    """Return current timezone-aware datetime in Asia/Kolkata."""
    return datetime.now(IST)


def to_ist(dt: datetime) -> datetime:
    """Ensure a datetime object is timezone-aware in Asia/Kolkata."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=IST)
    return dt.astimezone(IST)


def parse_ist_iso(value: str) -> datetime:
    """Parse an ISO-8601 string into an Asia/Kolkata timezone-aware datetime."""
    cleaned = value.strip()
    if cleaned.endswith("Z"):
        cleaned = cleaned[:-1] + "+00:00"
    dt = datetime.fromisoformat(cleaned)
    return to_ist(dt)


def format_ist_iso(dt: datetime) -> str:
    """Format a datetime as ISO-8601 in Asia/Kolkata."""
    return to_ist(dt).isoformat()
