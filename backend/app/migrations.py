import logging
from sqlalchemy import Engine, text

logger = logging.getLogger("skillswap")

ALLOWED_TABLES = {"members", "offers"}


def _existing_columns(conn, table_name: str) -> set[str]:
    if table_name not in ALLOWED_TABLES:
        raise ValueError(f"Unsupported table for column inspection: {table_name}")
    rows = conn.execute(text(f"PRAGMA table_info({table_name})")).fetchall()
    return {row[1] for row in rows}


def ensure_schema_migrations(engine: Engine) -> None:
    """Safely migrate existing SQLite tables by adding new columns without deleting data."""
    if engine.dialect.name != "sqlite":
        return

    with engine.begin() as conn:
        tables = {
            row[0]
            for row in conn.execute(
                text("SELECT name FROM sqlite_master WHERE type='table'")
            ).fetchall()
        }

        if "members" in tables:
            cols = _existing_columns(conn, "members")
            if "teaching_experience" not in cols:
                conn.execute(
                    text(
                        "ALTER TABLE members ADD COLUMN teaching_experience VARCHAR(160) NOT NULL DEFAULT 'Peer Mentor · Campus Workshop Lead'"
                    )
                )
                logger.info("Migrated members.teaching_experience column.")
            if "email" not in cols:
                conn.execute(
                    text("ALTER TABLE members ADD COLUMN email VARCHAR(160)")
                )
                logger.info("Migrated members.email column.")
            if "password_hash" not in cols:
                conn.execute(
                    text(
                        "ALTER TABLE members ADD COLUMN password_hash VARCHAR(255) NOT NULL DEFAULT ''"
                    )
                )
                logger.info("Migrated members.password_hash column.")
            if "role" not in cols:
                conn.execute(
                    text(
                        "ALTER TABLE members ADD COLUMN role VARCHAR(32) NOT NULL DEFAULT 'student'"
                    )
                )
                logger.info("Migrated members.role column.")

            conn.execute(
                text(
                    "CREATE UNIQUE INDEX IF NOT EXISTS ix_members_email ON members (email) WHERE email IS NOT NULL"
                )
            )

        if "offers" in tables:
            cols = _existing_columns(conn, "offers")
            if "image_url" not in cols:
                conn.execute(
                    text(
                        "ALTER TABLE offers ADD COLUMN image_url VARCHAR(255) NOT NULL DEFAULT ''"
                    )
                )
                logger.info("Migrated offers.image_url column.")
            if "learning_outcomes" not in cols:
                conn.execute(
                    text(
                        "ALTER TABLE offers ADD COLUMN learning_outcomes TEXT NOT NULL DEFAULT '[]'"
                    )
                )
                logger.info("Migrated offers.learning_outcomes column.")
            if "mentor_experience_level" not in cols:
                conn.execute(
                    text(
                        "ALTER TABLE offers ADD COLUMN mentor_experience_level VARCHAR(80) NOT NULL DEFAULT 'Peer Mentor'"
                    )
                )
                logger.info("Migrated offers.mentor_experience_level column.")
