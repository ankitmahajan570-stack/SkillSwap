from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from pathlib import Path
import sys
import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

# Ensure backend/ is importable
BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.database import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.models import Booking, Member, Offer, TimeSlot, Wallet  # noqa: E402
from app.seed import seed_database  # noqa: E402
from app.utils.time_utils import now_ist  # noqa: E402


@pytest.fixture()
def test_env(tmp_path):
    db_file = tmp_path / "test_skillswap.db"
    db_url = f"sqlite:///{db_file}"

    engine = create_engine(
        db_url,
        connect_args={"check_same_thread": False, "timeout": 30},
        future=True,
    )

    @event.listens_for(engine, "connect")
    def set_sqlite_pragmas(dbapi_connection, _connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.execute("PRAGMA busy_timeout=5000")
        cursor.close()

    TestingSessionLocal = sessionmaker(
        autocommit=False, autoflush=False, bind=engine, future=True
    )
    Base.metadata.create_all(bind=engine)

    with TestingSessionLocal() as db:
        seed_database(db, force_reset=False)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    client = TestClient(app)
    yield {
        "client": client,
        "SessionLocal": TestingSessionLocal,
        "engine": engine,
        "db_url": db_url,
    }
    app.dependency_overrides.clear()
    engine.dispose()


def _auth_headers(client: TestClient, member_id: str) -> dict[str, str]:
    res = client.post("/api/auth/demo-session", json={"member_id": member_id})
    assert res.status_code == 200, res.text
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def _create_offer_with_custom_slots(SessionLocal, mentor_id, title, cost, duration, start_times):
    with SessionLocal() as db:
        offer = Offer(
            id=f"off-test-{uuid.uuid4().hex[:8]}",
            mentor_id=mentor_id,
            title=title,
            category="Programming & Development",
            description="Test offer description",
            level="Beginner",
            duration_minutes=duration,
            credit_cost=cost,
        )
        db.add(offer)
        db.flush()
        slot_ids = []
        for st in start_times:
            slot = TimeSlot(
                id=f"slot-test-{uuid.uuid4().hex[:8]}",
                offer_id=offer.id,
                start_time=st,
                end_time=st + timedelta(minutes=duration),
                is_booked=False,
            )
            db.add(slot)
            slot_ids.append(slot.id)
        db.commit()
        return offer.id, slot_ids


def test_01_book_3_credit_session_deducts_balance_to_7(test_env):
    client = test_env["client"]
    rahul_headers = _auth_headers(client, "mem-rahul")
    offers = client.get("/api/offers?search=Python").json()
    python_offer = next(o for o in offers if o["title"] == "Python")
    slot_id = python_offer["available_slots"][0]["id"]

    res = client.post(
        "/api/bookings",
        json={"learner_id": "mem-rahul", "offer_id": python_offer["id"], "slot_id": slot_id},
        headers=rahul_headers,
    )
    assert res.status_code == 201
    booking = res.json()
    assert booking["credits_cost"] == 3
    assert booking["status"] == "BOOKED"

    wallet = client.get("/api/members/mem-rahul/wallet", headers=rahul_headers).json()
    assert wallet["current_balance"] == 7
    assert wallet["total_spent"] == 3
    assert wallet["is_ledger_consistent"] is True


def test_02_insufficient_credits_rejected(test_env):
    client = test_env["client"]
    SessionLocal = test_env["SessionLocal"]
    rahul_headers = _auth_headers(client, "mem-rahul")

    with SessionLocal() as db:
        w = db.query(Wallet).filter(Wallet.member_id == "mem-rahul").first()
        w.balance = 4
        w.starting_credits = 4
        db.commit()

    cpp_offer = next(o for o in client.get("/api/offers?search=C%2B%2B").json() if o["title"] == "C++")
    slot_id = cpp_offer["available_slots"][0]["id"]

    res = client.post(
        "/api/bookings",
        json={"learner_id": "mem-rahul", "offer_id": cpp_offer["id"], "slot_id": slot_id},
        headers=rahul_headers,
    )
    assert res.status_code == 400
    assert "Insufficient credits" in res.json()["detail"]


def test_03_self_booking_rejected(test_env):
    client = test_env["client"]
    ankit_headers = _auth_headers(client, "mem-ankit")
    python_offer = next(o for o in client.get("/api/offers?search=Python").json() if o["title"] == "Python")
    slot_id = python_offer["available_slots"][0]["id"]

    res = client.post(
        "/api/bookings",
        json={"learner_id": "mem-ankit", "offer_id": python_offer["id"], "slot_id": slot_id},
        headers=ankit_headers,
    )
    assert res.status_code == 400
    assert "own skill offer" in res.json()["detail"]


def test_04_occupied_slot_rejected(test_env):
    client = test_env["client"]
    rahul_headers = _auth_headers(client, "mem-rahul")
    priya_headers = _auth_headers(client, "mem-priya")
    python_offer = next(o for o in client.get("/api/offers?search=Python").json() if o["title"] == "Python")
    slot_id = python_offer["available_slots"][0]["id"]

    res1 = client.post(
        "/api/bookings",
        json={"learner_id": "mem-rahul", "offer_id": python_offer["id"], "slot_id": slot_id},
        headers=rahul_headers,
    )
    assert res1.status_code == 201

    res2 = client.post(
        "/api/bookings",
        json={"learner_id": "mem-priya", "offer_id": python_offer["id"], "slot_id": slot_id},
        headers=priya_headers,
    )
    assert res2.status_code == 409


def test_05_max_3_active_bookings_rejects_fourth(test_env):
    client = test_env["client"]
    SessionLocal = test_env["SessionLocal"]
    rahul_headers = _auth_headers(client, "mem-rahul")
    base = now_ist() + timedelta(days=1)

    offer_id, slot_ids = _create_offer_with_custom_slots(
        SessionLocal,
        "mem-ankit",
        "Distributed Systems",
        cost=1,
        duration=30,
        start_times=[
            base + timedelta(hours=1),
            base + timedelta(hours=3),
            base + timedelta(hours=5),
            base + timedelta(hours=7),
        ],
    )

    for idx in range(3):
        r = client.post(
            "/api/bookings",
            json={"learner_id": "mem-rahul", "offer_id": offer_id, "slot_id": slot_ids[idx]},
            headers=rahul_headers,
        )
        assert r.status_code == 201

    r4 = client.post(
        "/api/bookings",
        json={"learner_id": "mem-rahul", "offer_id": offer_id, "slot_id": slot_ids[3]},
        headers=rahul_headers,
    )
    assert r4.status_code == 400
    assert "Maximum active booking limit" in r4.json()["detail"]


def test_06_overlapping_sessions_rejected(test_env):
    client = test_env["client"]
    SessionLocal = test_env["SessionLocal"]
    rahul_headers = _auth_headers(client, "mem-rahul")
    start_a = now_ist() + timedelta(days=2, hours=2)
    start_overlap = start_a + timedelta(minutes=30)
    start_adjacent = start_a + timedelta(minutes=60)

    off_a, slots_a = _create_offer_with_custom_slots(
        SessionLocal, "mem-ankit", "Go Basics", cost=2, duration=60, start_times=[start_a]
    )
    off_b, slots_b = _create_offer_with_custom_slots(
        SessionLocal,
        "mem-aman",
        "Rust Basics",
        cost=2,
        duration=60,
        start_times=[start_overlap, start_adjacent],
    )

    r1 = client.post(
        "/api/bookings",
        json={"learner_id": "mem-rahul", "offer_id": off_a, "slot_id": slots_a[0]},
        headers=rahul_headers,
    )
    assert r1.status_code == 201

    r_overlap = client.post(
        "/api/bookings",
        json={"learner_id": "mem-rahul", "offer_id": off_b, "slot_id": slots_b[0]},
        headers=rahul_headers,
    )
    assert r_overlap.status_code == 400
    assert "overlaps" in r_overlap.json()["detail"]

    # Back-to-back session immediately after end time should succeed
    r_adjacent = client.post(
        "/api/bookings",
        json={"learner_id": "mem-rahul", "offer_id": off_b, "slot_id": slots_b[1]},
        headers=rahul_headers,
    )
    assert r_adjacent.status_code == 201


def test_07_cancel_5_hours_before_start_full_refund(test_env):
    client = test_env["client"]
    SessionLocal = test_env["SessionLocal"]
    rahul_headers = _auth_headers(client, "mem-rahul")
    start_time = now_ist() + timedelta(hours=5)

    offer_id, slot_ids = _create_offer_with_custom_slots(
        SessionLocal, "mem-ankit", "SQL Mastery", cost=3, duration=60, start_times=[start_time]
    )
    b = client.post(
        "/api/bookings",
        json={"learner_id": "mem-rahul", "offer_id": offer_id, "slot_id": slot_ids[0]},
        headers=rahul_headers,
    ).json()

    c = client.post(
        f"/api/bookings/{b['id']}/cancel",
        json={"member_id": "mem-rahul"},
        headers=rahul_headers,
    )
    assert c.status_code == 200
    assert c.json()["status"] == "CANCELLED"
    assert c.json()["refund_amount"] == 3

    wallet = client.get("/api/members/mem-rahul/wallet", headers=rahul_headers).json()
    assert wallet["current_balance"] == 10
    assert wallet["total_refunds"] == 3
    assert wallet["is_ledger_consistent"] is True


def test_08_cancel_1_hour_before_start_50_percent_floor_refund(test_env):
    client = test_env["client"]
    SessionLocal = test_env["SessionLocal"]
    rahul_headers = _auth_headers(client, "mem-rahul")
    start_time = now_ist() + timedelta(hours=1)

    offer_id, slot_ids = _create_offer_with_custom_slots(
        SessionLocal, "mem-ankit", "Docker 101", cost=3, duration=60, start_times=[start_time]
    )
    b = client.post(
        "/api/bookings",
        json={"learner_id": "mem-rahul", "offer_id": offer_id, "slot_id": slot_ids[0]},
        headers=rahul_headers,
    ).json()

    c = client.post(
        f"/api/bookings/{b['id']}/cancel",
        json={"member_id": "mem-rahul"},
        headers=rahul_headers,
    )
    assert c.status_code == 200
    assert c.json()["status"] == "CANCELLED"
    assert c.json()["refund_amount"] == 1

    wallet = client.get("/api/members/mem-rahul/wallet", headers=rahul_headers).json()
    assert wallet["current_balance"] == 8  # 10 - 3 + 1
    assert wallet["total_refunds"] == 1
    assert wallet["is_ledger_consistent"] is True


def test_09_cancel_completed_session_rejected(test_env):
    client = test_env["client"]
    SessionLocal = test_env["SessionLocal"]
    rahul_headers = _auth_headers(client, "mem-rahul")
    ankit_headers = _auth_headers(client, "mem-ankit")
    start_time = now_ist() + timedelta(hours=2)

    offer_id, slot_ids = _create_offer_with_custom_slots(
        SessionLocal, "mem-ankit", "Linux CLI", cost=2, duration=30, start_times=[start_time]
    )
    b = client.post(
        "/api/bookings",
        json={"learner_id": "mem-rahul", "offer_id": offer_id, "slot_id": slot_ids[0]},
        headers=rahul_headers,
    ).json()

    with SessionLocal() as db:
        slot = db.query(TimeSlot).filter(TimeSlot.id == slot_ids[0]).first()
        slot.start_time = now_ist() - timedelta(minutes=30)
        slot.end_time = now_ist()
        db.commit()

    comp = client.post(
        f"/api/bookings/{b['id']}/complete",
        json={"mentor_id": "mem-ankit"},
        headers=ankit_headers,
    )
    assert comp.status_code == 200

    cancel_res = client.post(
        f"/api/bookings/{b['id']}/cancel",
        json={"member_id": "mem-rahul"},
        headers=rahul_headers,
    )
    assert cancel_res.status_code == 400
    assert "Completed bookings cannot be cancelled" in cancel_res.json()["detail"]


def test_10_complete_before_start_rejected(test_env):
    client = test_env["client"]
    rahul_headers = _auth_headers(client, "mem-rahul")
    ankit_headers = _auth_headers(client, "mem-ankit")
    python_offer = next(o for o in client.get("/api/offers?search=Python").json() if o["title"] == "Python")
    slot_id = python_offer["available_slots"][0]["id"]

    b = client.post(
        "/api/bookings",
        json={"learner_id": "mem-rahul", "offer_id": python_offer["id"], "slot_id": slot_id},
        headers=rahul_headers,
    ).json()

    comp = client.post(
        f"/api/bookings/{b['id']}/complete",
        json={"mentor_id": "mem-ankit"},
        headers=ankit_headers,
    )
    assert comp.status_code == 400
    assert "before its scheduled start time" in comp.json()["detail"]


def test_11_and_17_complete_after_start_transfers_credits_only_on_completion(test_env):
    client = test_env["client"]
    SessionLocal = test_env["SessionLocal"]
    rahul_headers = _auth_headers(client, "mem-rahul")
    ankit_headers = _auth_headers(client, "mem-ankit")
    start_time = now_ist() + timedelta(hours=3)

    offer_id, slot_ids = _create_offer_with_custom_slots(
        SessionLocal, "mem-ankit", "FastAPI Pro", cost=3, duration=60, start_times=[start_time]
    )
    b = client.post(
        "/api/bookings",
        json={"learner_id": "mem-rahul", "offer_id": offer_id, "slot_id": slot_ids[0]},
        headers=rahul_headers,
    ).json()

    # Scenario 17: Mentor must NOT earn credits at booking time
    mentor_wallet_before = client.get("/api/members/mem-ankit/wallet", headers=ankit_headers).json()
    assert mentor_wallet_before["current_balance"] == 10
    assert mentor_wallet_before["total_earned"] == 0

    with SessionLocal() as db:
        slot = db.query(TimeSlot).filter(TimeSlot.id == slot_ids[0]).first()
        slot.start_time = now_ist() - timedelta(minutes=15)
        slot.end_time = now_ist() + timedelta(minutes=45)
        db.commit()

    # Scenario 11: Complete after start transfers credits
    comp = client.post(
        f"/api/bookings/{b['id']}/complete",
        json={"mentor_id": "mem-ankit"},
        headers=ankit_headers,
    )
    assert comp.status_code == 200
    assert comp.json()["status"] == "COMPLETED"

    mentor_wallet_after = client.get("/api/members/mem-ankit/wallet", headers=ankit_headers).json()
    assert mentor_wallet_after["current_balance"] == 13
    assert mentor_wallet_after["total_earned"] == 3
    assert mentor_wallet_after["is_ledger_consistent"] is True


def test_12_rate_completed_session_twice_rejected(test_env):
    client = test_env["client"]
    SessionLocal = test_env["SessionLocal"]
    rahul_headers = _auth_headers(client, "mem-rahul")
    ankit_headers = _auth_headers(client, "mem-ankit")
    start_time = now_ist() + timedelta(hours=2)

    offer_id, slot_ids = _create_offer_with_custom_slots(
        SessionLocal, "mem-ankit", "Testing Guide", cost=2, duration=30, start_times=[start_time]
    )
    b = client.post(
        "/api/bookings",
        json={"learner_id": "mem-rahul", "offer_id": offer_id, "slot_id": slot_ids[0]},
        headers=rahul_headers,
    ).json()

    # Cannot rate before completion
    r_early = client.post(
        f"/api/bookings/{b['id']}/rating",
        json={"learner_id": "mem-rahul", "stars": 5, "comment": "Too early"},
        headers=rahul_headers,
    )
    assert r_early.status_code == 400

    with SessionLocal() as db:
        slot = db.query(TimeSlot).filter(TimeSlot.id == slot_ids[0]).first()
        slot.start_time = now_ist() - timedelta(minutes=10)
        slot.end_time = now_ist() + timedelta(minutes=20)
        db.commit()

    client.post(
        f"/api/bookings/{b['id']}/complete",
        json={"mentor_id": "mem-ankit"},
        headers=ankit_headers,
    )

    r1 = client.post(
        f"/api/bookings/{b['id']}/rating",
        json={"learner_id": "mem-rahul", "stars": 5, "comment": "Great session!"},
        headers=rahul_headers,
    )
    assert r1.status_code == 201

    offer_after = client.get(f"/api/offers/{offer_id}").json()
    assert offer_after["average_rating"] == 5.0
    assert offer_after["rating_count"] == 1

    r2 = client.post(
        f"/api/bookings/{b['id']}/rating",
        json={"learner_id": "mem-rahul", "stars": 4, "comment": "Duplicate"},
        headers=rahul_headers,
    )
    assert r2.status_code == 409


def test_13_create_offer_without_slot_rejected(test_env):
    client = test_env["client"]
    ankit_headers = _auth_headers(client, "mem-ankit")
    res = client.post(
        "/api/offers",
        json={
            "mentor_id": "mem-ankit",
            "title": "Empty Slot Offer",
            "category": "Programming",
            "description": "Should fail because no slots provided",
            "level": "Beginner",
            "duration_minutes": 30,
            "credit_cost": 2,
            "slot_start_times": [],
        },
        headers=ankit_headers,
    )
    assert res.status_code == 422


def test_14_persistence_across_new_database_session(test_env):
    client = test_env["client"]
    db_url = test_env["db_url"]
    rahul_headers = _auth_headers(client, "mem-rahul")

    python_offer = next(o for o in client.get("/api/offers?search=Python").json() if o["title"] == "Python")
    slot_id = python_offer["available_slots"][0]["id"]

    b = client.post(
        "/api/bookings",
        json={"learner_id": "mem-rahul", "offer_id": python_offer["id"], "slot_id": slot_id},
        headers=rahul_headers,
    ).json()

    fresh_engine = create_engine(db_url, future=True)
    FreshSession = sessionmaker(bind=fresh_engine, future=True)
    with FreshSession() as fresh_db:
        saved_booking = fresh_db.query(Booking).filter(Booking.id == b["id"]).first()
        saved_wallet = fresh_db.query(Wallet).filter(Wallet.member_id == "mem-rahul").first()
        assert saved_booking is not None
        assert saved_booking.status == "BOOKED"
        assert saved_wallet.balance == 7
    fresh_engine.dispose()


def test_15_wallet_balances_match_ledger_across_operations(test_env):
    client = test_env["client"]
    SessionLocal = test_env["SessionLocal"]
    rahul_headers = _auth_headers(client, "mem-rahul")
    s1 = now_ist() + timedelta(hours=5)
    s2 = now_ist() + timedelta(hours=1)

    off_id, slot_ids = _create_offer_with_custom_slots(
        SessionLocal, "mem-ankit", "TypeScript", cost=3, duration=30, start_times=[s1, s2]
    )

    b1 = client.post(
        "/api/bookings",
        json={"learner_id": "mem-rahul", "offer_id": off_id, "slot_id": slot_ids[0]},
        headers=rahul_headers,
    ).json()
    b2 = client.post(
        "/api/bookings",
        json={"learner_id": "mem-rahul", "offer_id": off_id, "slot_id": slot_ids[1]},
        headers=rahul_headers,
    ).json()

    client.post(f"/api/bookings/{b1['id']}/cancel", json={"member_id": "mem-rahul"}, headers=rahul_headers)
    client.post(f"/api/bookings/{b2['id']}/cancel", json={"member_id": "mem-rahul"}, headers=rahul_headers)

    w = client.get("/api/members/mem-rahul/wallet", headers=rahul_headers).json()
    assert w["starting_credits"] + w["ledger_sum"] == w["current_balance"]
    assert w["current_balance"] == 8
    assert w["is_ledger_consistent"] is True


def test_16_cancellation_frees_slot_for_rebooking(test_env):
    client = test_env["client"]
    rahul_headers = _auth_headers(client, "mem-rahul")
    priya_headers = _auth_headers(client, "mem-priya")
    python_offer = next(o for o in client.get("/api/offers?search=Python").json() if o["title"] == "Python")
    slot_id = python_offer["available_slots"][0]["id"]

    b1 = client.post(
        "/api/bookings",
        json={"learner_id": "mem-rahul", "offer_id": python_offer["id"], "slot_id": slot_id},
        headers=rahul_headers,
    ).json()

    slots_mid = client.get(f"/api/offers/{python_offer['id']}/slots").json()
    assert next(s for s in slots_mid if s["id"] == slot_id)["is_booked"] is True

    client.post(f"/api/bookings/{b1['id']}/cancel", json={"member_id": "mem-rahul"}, headers=rahul_headers)

    slots_after = client.get(f"/api/offers/{python_offer['id']}/slots").json()
    assert next(s for s in slots_after if s["id"] == slot_id)["is_booked"] is False

    b2 = client.post(
        "/api/bookings",
        json={"learner_id": "mem-priya", "offer_id": python_offer["id"], "slot_id": slot_id},
        headers=priya_headers,
    )
    assert b2.status_code == 201


def test_18_concurrent_booking_prevents_double_booking(test_env):
    SessionLocal = test_env["SessionLocal"]
    from app.services.booking_service import create_booking

    start_time = now_ist() + timedelta(days=2, hours=4)
    offer_id, slot_ids = _create_offer_with_custom_slots(
        SessionLocal, "mem-ankit", "Concurrency Lab", cost=2, duration=60, start_times=[start_time]
    )
    target_slot = slot_ids[0]
    learners = ["mem-rahul", "mem-priya", "mem-aman", "mem-neha"]

    def attempt(learner_id: str):
        with SessionLocal() as db:
            try:
                booking = create_booking(db, learner_id=learner_id, offer_id=offer_id, slot_id=target_slot)
                return ("ok", booking.id)
            except Exception as exc:
                return ("err", str(exc))

    with ThreadPoolExecutor(max_workers=4) as pool:
        results = list(pool.map(attempt, learners))

    successes = [r for r in results if r[0] == "ok"]
    failures = [r for r in results if r[0] == "err"]
    assert len(successes) == 1
    assert len(failures) == 3


def test_19_marketplace_search_filter_sort(test_env):
    client = test_env["client"]

    by_skill = client.get("/api/offers?search=Python").json()
    assert len(by_skill) >= 1
    assert any(o["title"] == "Python" for o in by_skill)

    combined = client.get(
        "/api/offers?search=Neha&category=UI%2FUX%20Design&level=Intermediate&sort_by=credit_cost&sort_order=desc"
    ).json()
    assert len(combined) == 1
    assert combined[0]["title"] == "UI/UX"
    assert combined[0]["mentor_name"] == "Neha"

    legacy = client.get("/api/offers?category=Design").json()
    assert any(o["category"] == "Graphic Design" for o in legacy)

    sorted_asc = client.get("/api/offers?sort_by=credit_cost&sort_order=asc").json()
    costs = [o["credit_cost"] for o in sorted_asc]
    assert costs == sorted(costs)


def test_20_stats_leaderboard_recommendations_and_analytics(test_env):
    client = test_env["client"]
    SessionLocal = test_env["SessionLocal"]
    rahul_headers = _auth_headers(client, "mem-rahul")
    ankit_headers = _auth_headers(client, "mem-ankit")

    stats = client.get("/api/stats").json()
    assert stats["active_members"] == 5
    assert stats["total_offers"] >= 12
    assert stats["total_open_slots"] >= 48

    start_time = now_ist() + timedelta(hours=2)
    off_id, slot_ids = _create_offer_with_custom_slots(
        SessionLocal, "mem-ankit", "Async Python", cost=3, duration=60, start_times=[start_time]
    )
    b = client.post(
        "/api/bookings",
        json={"learner_id": "mem-rahul", "offer_id": off_id, "slot_id": slot_ids[0]},
        headers=rahul_headers,
    ).json()

    with SessionLocal() as db:
        slot = db.query(TimeSlot).filter(TimeSlot.id == slot_ids[0]).first()
        slot.start_time = now_ist() - timedelta(minutes=20)
        slot.end_time = now_ist() + timedelta(minutes=40)
        db.commit()

    client.post(f"/api/bookings/{b['id']}/complete", json={"mentor_id": "mem-ankit"}, headers=ankit_headers)

    lb = client.get("/api/leaderboard").json()
    assert lb[0]["member_id"] == "mem-ankit"
    assert lb[0]["completed_sessions_taught"] == 1
    assert lb[0]["credits_earned"] == 3

    recs = client.get("/api/recommendations/mem-rahul", headers=rahul_headers).json()
    assert len(recs) >= 1
    assert all(r["offer"]["mentor_id"] != "mem-rahul" for r in recs)

    analytics = client.get("/api/analytics/mem-ankit", headers=ankit_headers).json()
    assert analytics["skills_taught"] == 1
    assert analytics["credits_earned"] == 3


def test_21_mentor_offer_and_cancellation_edge_validations(test_env):
    client = test_env["client"]
    ankit_headers = _auth_headers(client, "mem-ankit")
    future_iso = (now_ist() + timedelta(days=2)).isoformat()
    past_iso = (now_ist() - timedelta(hours=2)).isoformat()

    assert (
        client.post(
            "/api/offers",
            json={
                "mentor_id": "mem-ankit",
                "title": "   ",
                "category": "Programming",
                "description": "Valid desc",
                "level": "Beginner",
                "duration_minutes": 30,
                "credit_cost": 2,
                "slot_start_times": [future_iso],
            },
            headers=ankit_headers,
        ).status_code
        == 422
    )

    assert (
        client.post(
            "/api/offers",
            json={
                "mentor_id": "mem-ankit",
                "title": "Bad Duration",
                "category": "Programming",
                "description": "Valid desc",
                "level": "Beginner",
                "duration_minutes": 45,
                "credit_cost": 2,
                "slot_start_times": [future_iso],
            },
            headers=ankit_headers,
        ).status_code
        == 422
    )

    assert (
        client.post(
            "/api/offers",
            json={
                "mentor_id": "mem-ankit",
                "title": "Bad Cost",
                "category": "Programming",
                "description": "Valid desc",
                "level": "Beginner",
                "duration_minutes": 30,
                "credit_cost": 6,
                "slot_start_times": [future_iso],
            },
            headers=ankit_headers,
        ).status_code
        == 422
    )

    assert (
        client.post(
            "/api/offers",
            json={
                "mentor_id": "mem-ankit",
                "title": "Past Slot",
                "category": "Programming",
                "description": "Valid desc",
                "level": "Beginner",
                "duration_minutes": 30,
                "credit_cost": 2,
                "slot_start_times": [past_iso],
            },
            headers=ankit_headers,
        ).status_code
        == 400
    )


def test_22_twenty_categories_and_32_offers_with_images(test_env):
    client = test_env["client"]

    categories = client.get("/api/categories").json()
    assert len(categories) == 20
    for cat in categories:
        assert cat["image_url"]
        assert cat["icon"]
        assert cat["offer_count"] >= 1

    offers = client.get("/api/offers").json()
    assert len(offers) >= 32
    assert all(o["image_url"] for o in offers)
    assert all(isinstance(o["learning_outcomes"], list) and len(o["learning_outcomes"]) >= 2 for o in offers)


def test_23_advanced_filters_and_similar_offers(test_env):
    client = test_env["client"]

    filtered = client.get(
        "/api/offers?min_credits=2&max_credits=3&available_only=true&sort_by=open_slots&sort_order=desc"
    ).json()
    assert len(filtered) >= 1
    assert all(2 <= o["credit_cost"] <= 3 for o in filtered)
    assert all(o["open_slots_count"] > 0 for o in filtered)
    slot_counts = [o["open_slots_count"] for o in filtered]
    assert slot_counts == sorted(slot_counts, reverse=True)

    first_id = filtered[0]["id"]
    similar = client.get(f"/api/offers/{first_id}/similar").json()
    assert 1 <= len(similar) <= 4
    assert all(o["id"] != first_id for o in similar)


def test_24_persistent_notifications_and_achievements_lifecycle(test_env):
    client = test_env["client"]
    SessionLocal = test_env["SessionLocal"]
    rahul_headers = _auth_headers(client, "mem-rahul")
    ankit_headers = _auth_headers(client, "mem-ankit")
    start_time = now_ist() + timedelta(hours=3)

    off_id, slot_ids = _create_offer_with_custom_slots(
        SessionLocal, "mem-ankit", "System Design", cost=3, duration=60, start_times=[start_time]
    )
    b = client.post(
        "/api/bookings",
        json={"learner_id": "mem-rahul", "offer_id": off_id, "slot_id": slot_ids[0]},
        headers=rahul_headers,
    ).json()

    rahul_notifs = client.get("/api/notifications/mem-rahul", headers=rahul_headers).json()
    ankit_notifs = client.get("/api/notifications/mem-ankit", headers=ankit_headers).json()
    assert any(n["event_type"] == "BOOKING_CONFIRMED" for n in rahul_notifs)
    assert any(n["event_type"] == "NEW_BOOKING_RECEIVED" for n in ankit_notifs)

    first_notif_id = rahul_notifs[0]["id"]
    read_res = client.post(
        f"/api/notifications/{first_notif_id}/read?member_id=mem-rahul",
        headers=rahul_headers,
    )
    assert read_res.status_code == 200
    assert read_res.json()["is_read"] is True

    with SessionLocal() as db:
        slot = db.query(TimeSlot).filter(TimeSlot.id == slot_ids[0]).first()
        slot.start_time = now_ist() - timedelta(minutes=10)
        slot.end_time = now_ist() + timedelta(minutes=50)
        db.commit()

    client.post(f"/api/bookings/{b['id']}/complete", json={"mentor_id": "mem-ankit"}, headers=ankit_headers)

    rahul_ach = client.get("/api/achievements/mem-rahul", headers=rahul_headers).json()
    ankit_ach = client.get("/api/achievements/mem-ankit", headers=ankit_headers).json()
    assert next(a for a in rahul_ach if a["code"] == "first_lesson")["unlocked"] is True
    assert next(a for a in ankit_ach if a["code"] == "first_mentor")["unlocked"] is True

    mark_all = client.post("/api/notifications/mem-ankit/read-all", headers=ankit_headers)
    assert mark_all.status_code == 200
    ankit_after = client.get("/api/notifications/mem-ankit", headers=ankit_headers).json()
    assert all(n["is_read"] is True for n in ankit_after)


def test_25_booking_scoped_messaging_and_unread_counts(test_env):
    client = test_env["client"]
    rahul_headers = _auth_headers(client, "mem-rahul")
    ankit_headers = _auth_headers(client, "mem-ankit")
    neha_headers = _auth_headers(client, "mem-neha")

    python_offer = next(o for o in client.get("/api/offers?search=Python").json() if o["title"] == "Python")
    slot_id = python_offer["available_slots"][0]["id"]

    b = client.post(
        "/api/bookings",
        json={"learner_id": "mem-rahul", "offer_id": python_offer["id"], "slot_id": slot_id},
        headers=rahul_headers,
    ).json()

    send_res = client.post(
        f"/api/bookings/{b['id']}/messages",
        json={"sender_id": "mem-rahul", "content": "Hi Ankit, should I install Python 3.12 beforehand?"},
        headers=rahul_headers,
    )
    assert send_res.status_code == 201
    assert send_res.json()["receiver_id"] == "mem-ankit"

    # Unrelated authenticated member cannot read messages
    forbidden_res = client.get(
        f"/api/bookings/{b['id']}/messages?viewer_id=mem-neha",
        headers=neha_headers,
    )
    assert forbidden_res.status_code == 403

    unread_before = client.get("/api/members/mem-ankit/unread-messages", headers=ankit_headers).json()
    assert unread_before["total_unread"] == 1
    assert unread_before["unread_by_booking"][b["id"]] == 1

    msgs = client.get(
        f"/api/bookings/{b['id']}/messages?viewer_id=mem-ankit",
        headers=ankit_headers,
    ).json()
    assert len(msgs) == 1
    assert msgs[0]["sender_id"] == "mem-rahul"

    unread_after = client.get("/api/members/mem-ankit/unread-messages", headers=ankit_headers).json()
    assert unread_after["total_unread"] == 0


def test_26_mentor_profile_reviews_summary_and_interests(test_env):
    client = test_env["client"]
    SessionLocal = test_env["SessionLocal"]
    rahul_headers = _auth_headers(client, "mem-rahul")
    ankit_headers = _auth_headers(client, "mem-ankit")
    start_time = now_ist() + timedelta(hours=2)

    off_id, slot_ids = _create_offer_with_custom_slots(
        SessionLocal, "mem-ankit", "Docker & Cloud", cost=2, duration=60, start_times=[start_time]
    )
    b = client.post(
        "/api/bookings",
        json={"learner_id": "mem-rahul", "offer_id": off_id, "slot_id": slot_ids[0]},
        headers=rahul_headers,
    ).json()

    with SessionLocal() as db:
        slot = db.query(TimeSlot).filter(TimeSlot.id == slot_ids[0]).first()
        slot.start_time = now_ist() - timedelta(minutes=20)
        slot.end_time = now_ist() + timedelta(minutes=40)
        db.commit()

    client.post(f"/api/bookings/{b['id']}/complete", json={"mentor_id": "mem-ankit"}, headers=ankit_headers)
    client.post(
        f"/api/bookings/{b['id']}/rating",
        json={"learner_id": "mem-rahul", "stars": 5, "comment": "Super clear explanations!"},
        headers=rahul_headers,
    )

    reviews_summary = client.get(f"/api/offers/{off_id}/reviews").json()
    assert reviews_summary["average_rating"] == 5.0
    assert reviews_summary["total_reviews"] == 1
    assert next(d for d in reviews_summary["distribution"] if d["stars"] == 5)["count"] == 1

    mentor_profile = client.get("/api/mentors/mem-ankit").json()
    assert mentor_profile["member"]["id"] == "mem-ankit"
    assert mentor_profile["total_completed_sessions"] == 1
    assert mentor_profile["total_reviews"] == 1
    assert len(mentor_profile["offers"]) >= 1

    put_int = client.put(
        "/api/interests/mem-rahul",
        json={"categories": ["Cybersecurity", "Cloud Computing"]},
        headers=rahul_headers,
    )
    assert put_int.status_code == 200
    assert set(put_int.json()) == {"Cybersecurity", "Cloud Computing"}

    recs = client.get("/api/recommendations/mem-rahul", headers=rahul_headers).json()
    assert any(r["offer"]["category"] in {"Cybersecurity", "Cloud Computing"} for r in recs)

    learner_lb = client.get("/api/leaderboard/learners").json()
    assert learner_lb[0]["member_id"] == "mem-rahul"
    assert learner_lb[0]["completed_sessions_learned"] == 1


def test_27_past_slot_booking_rejected(test_env):
    client = test_env["client"]
    SessionLocal = test_env["SessionLocal"]
    rahul_headers = _auth_headers(client, "mem-rahul")
    past_start = now_ist() - timedelta(hours=2)

    offer_id, slot_ids = _create_offer_with_custom_slots(
        SessionLocal, "mem-ankit", "Legacy CLI", cost=2, duration=60, start_times=[past_start]
    )
    res = client.post(
        "/api/bookings",
        json={"learner_id": "mem-rahul", "offer_id": offer_id, "slot_id": slot_ids[0]},
        headers=rahul_headers,
    )
    assert res.status_code == 400
    assert "past" in res.json()["detail"].lower()


def test_28_unauthorized_cancellation_rejected(test_env):
    client = test_env["client"]
    rahul_headers = _auth_headers(client, "mem-rahul")
    priya_headers = _auth_headers(client, "mem-priya")
    python_offer = next(o for o in client.get("/api/offers?search=Python").json() if o["title"] == "Python")
    slot_id = python_offer["available_slots"][0]["id"]

    b = client.post(
        "/api/bookings",
        json={"learner_id": "mem-rahul", "offer_id": python_offer["id"], "slot_id": slot_id},
        headers=rahul_headers,
    ).json()

    # Priya cannot cancel Rahul's booking even with her own valid token
    unauth = client.post(
        f"/api/bookings/{b['id']}/cancel",
        json={},
        headers=priya_headers,
    )
    assert unauth.status_code == 403


def test_29_mentor_desk_manage_offer_and_slots(test_env):
    client = test_env["client"]
    ankit_headers = _auth_headers(client, "mem-ankit")
    rahul_headers = _auth_headers(client, "mem-rahul")
    future_1 = (now_ist() + timedelta(days=3, hours=1)).isoformat()
    future_2 = (now_ist() + timedelta(days=3, hours=4)).isoformat()
    past_iso = (now_ist() - timedelta(hours=1)).isoformat()

    created = client.post(
        "/api/offers",
        json={
            "mentor_id": "mem-ankit",
            "title": "System Architecture Clinic",
            "category": "Programming & Development",
            "description": "Design scalable APIs and SQLite transactions.",
            "level": "Intermediate",
            "duration_minutes": 60,
            "credit_cost": 3,
            "slot_start_times": [future_1],
        },
        headers=ankit_headers,
    )
    assert created.status_code == 201
    offer = created.json()
    offer_id = offer["id"]

    # Non-owner cannot edit offer
    unauth_edit = client.patch(
        f"/api/offers/{offer_id}",
        json={"mentor_id": "mem-rahul", "title": "Hijacked Title"},
        headers=rahul_headers,
    )
    assert unauth_edit.status_code == 403

    edited = client.patch(
        f"/api/offers/{offer_id}",
        json={
            "mentor_id": "mem-ankit",
            "title": "System Architecture & Transactions",
            "level": "Advanced",
            "credit_cost": 4,
        },
        headers=ankit_headers,
    )
    assert edited.status_code == 200
    assert edited.json()["title"] == "System Architecture & Transactions"
    assert edited.json()["level"] == "Advanced"
    assert edited.json()["credit_cost"] == 4

    assert (
        client.post(
            f"/api/offers/{offer_id}/slots",
            json={"mentor_id": "mem-ankit", "slot_start_times": [past_iso]},
            headers=ankit_headers,
        ).status_code
        == 400
    )
    assert (
        client.post(
            f"/api/offers/{offer_id}/slots",
            json={"mentor_id": "mem-ankit", "slot_start_times": [future_1]},
            headers=ankit_headers,
        ).status_code
        == 409
    )

    added = client.post(
        f"/api/offers/{offer_id}/slots",
        json={"mentor_id": "mem-ankit", "slot_start_times": [future_2]},
        headers=ankit_headers,
    )
    assert added.status_code == 201
    assert len(added.json()["available_slots"]) == 2

    slot_to_remove = added.json()["available_slots"][0]["id"]
    slot_to_book = added.json()["available_slots"][1]["id"]
    removed = client.delete(
        f"/api/offers/{offer_id}/slots/{slot_to_remove}?mentor_id=mem-ankit",
        headers=ankit_headers,
    )
    assert removed.status_code == 200
    assert len(removed.json()["available_slots"]) == 1

    booked = client.post(
        "/api/bookings",
        json={"learner_id": "mem-rahul", "offer_id": offer_id, "slot_id": slot_to_book},
        headers=rahul_headers,
    )
    assert booked.status_code == 201
    assert (
        client.delete(
            f"/api/offers/{offer_id}/slots/{slot_to_book}?mentor_id=mem-ankit",
            headers=ankit_headers,
        ).status_code
        == 409
    )
    assert (
        client.delete(
            f"/api/offers/{offer_id}?mentor_id=mem-ankit",
            headers=ankit_headers,
        ).status_code
        == 409
    )

    unused = client.post(
        "/api/offers",
        json={
            "mentor_id": "mem-ankit",
            "title": "Temporary Draft Skill",
            "category": "Cloud Computing",
            "description": "Will be deleted cleanly.",
            "level": "Beginner",
            "duration_minutes": 30,
            "credit_cost": 1,
            "slot_start_times": [future_2],
        },
        headers=ankit_headers,
    ).json()
    del_res = client.delete(
        f"/api/offers/{unused['id']}?mentor_id=mem-ankit",
        headers=ankit_headers,
    )
    assert del_res.status_code == 200
    assert del_res.json()["deleted"] is True
    assert client.get(f"/api/offers/{unused['id']}").status_code == 404


def test_30_registration_login_profile_update_and_least_privilege(test_env):
    client = test_env["client"]
    SessionLocal = test_env["SessionLocal"]

    # Register new student account (attempting extra fields like role='admin' is ignored)
    reg = client.post(
        "/api/auth/register",
        json={
            "name": "Riya Sharma",
            "email": "Riya@College.Edu",
            "password": "StrongPass@2026",
            "department": "Computer Science",
            "year_of_study": "2nd Year",
            "bio": "Curious about React and FastAPI.",
            "role": "admin",
        },
    )
    assert reg.status_code == 201, reg.text
    reg_data = reg.json()
    assert reg_data["access_token"]
    assert reg_data["member"]["email"] == "riya@college.edu"
    assert reg_data["member"]["role"] == "student"
    assert reg_data["member"]["wallet_balance"] == 10
    assert reg_data["member"]["starting_credits"] == 10

    # Password stored as salted scrypt hash (never plaintext)
    with SessionLocal() as db:
        saved = db.query(Member).filter(Member.id == reg_data["member"]["id"]).first()
        assert saved.password_hash.startswith("scrypt$")
        assert "StrongPass@2026" not in saved.password_hash

    # Duplicate email rejected
    dup = client.post(
        "/api/auth/register",
        json={
            "name": "Riya Duplicate",
            "email": "riya@college.edu",
            "password": "AnotherPassword123",
            "department": "IT",
            "year_of_study": "1st Year",
        },
    )
    assert dup.status_code == 409

    # Wrong password rejected with 401
    bad_login = client.post(
        "/api/auth/login",
        json={"email": "riya@college.edu", "password": "WrongPassword!"},
    )
    assert bad_login.status_code == 401

    # Valid login returns bearer token + profile update works
    good_login = client.post(
        "/api/auth/login",
        json={"email": "riya@college.edu", "password": "StrongPass@2026"},
    )
    assert good_login.status_code == 200
    token = good_login.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    updated = client.patch(
        "/api/auth/me",
        json={"bio": "Updated bio after signing in.", "year_of_study": "3rd Year"},
        headers=headers,
    )
    assert updated.status_code == 200
    assert updated.json()["bio"] == "Updated bio after signing in."
    assert updated.json()["year_of_study"] == "3rd Year"


def test_31_unauthenticated_requests_rejected_with_401(test_env):
    client = test_env["client"]
    python_offer = next(o for o in client.get("/api/offers?search=Python").json() if o["title"] == "Python")
    slot_id = python_offer["available_slots"][0]["id"]

    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/members/mem-rahul/wallet").status_code == 401
    assert client.get("/api/members/mem-rahul/bookings").status_code == 401
    assert client.get("/api/notifications/mem-rahul").status_code == 401
    assert (
        client.post(
            "/api/bookings",
            json={"learner_id": "mem-rahul", "offer_id": python_offer["id"], "slot_id": slot_id},
        ).status_code
        == 401
    )
    assert client.post("/api/demo/reset").status_code == 401

    rahul_headers = _auth_headers(client, "mem-rahul")
    reset_res = client.post("/api/demo/reset", headers=rahul_headers)
    assert reset_res.status_code == 200
    assert reset_res.json()["status"] == "reset_complete"
    assert reset_res.json()["members"] == 5


def test_32_cross_user_idor_rejected_with_403(test_env):
    client = test_env["client"]
    rahul_headers = _auth_headers(client, "mem-rahul")
    python_offer = next(o for o in client.get("/api/offers?search=Python").json() if o["title"] == "Python")
    slot_id = python_offer["available_slots"][0]["id"]

    # Rahul cannot read Ankit's wallet, bookings, analytics, or notifications
    assert client.get("/api/members/mem-ankit/wallet", headers=rahul_headers).status_code == 403
    assert client.get("/api/members/mem-ankit/bookings", headers=rahul_headers).status_code == 403
    assert client.get("/api/notifications/mem-ankit", headers=rahul_headers).status_code == 403
    assert client.get("/api/analytics/mem-ankit", headers=rahul_headers).status_code == 403

    # Rahul cannot forge Priya's learner_id when booking
    assert (
        client.post(
            "/api/bookings",
            json={"learner_id": "mem-priya", "offer_id": python_offer["id"], "slot_id": slot_id},
            headers=rahul_headers,
        ).status_code
        == 403
    )

    # Demo session cannot impersonate a newly registered account
    reg = client.post(
        "/api/auth/register",
        json={
            "name": "Kabir",
            "email": "kabir@college.edu",
            "password": "Password@999",
            "department": "ECE",
            "year_of_study": "2nd Year",
        },
    ).json()
    assert (
        client.post(
            "/api/auth/demo-session",
            json={"member_id": reg["member"]["id"]},
        ).status_code
        == 403
    )


def test_33_tampered_tokens_rejected_with_401(test_env):
    client = test_env["client"]
    rahul_headers = _auth_headers(client, "mem-rahul")
    valid_token = rahul_headers["Authorization"].split(" ", 1)[1]
    tampered = valid_token[:-3] + ("AAA" if not valid_token.endswith("AAA") else "BBB")

    assert (
        client.get("/api/auth/me", headers={"Authorization": f"Bearer {tampered}"}).status_code
        == 401
    )
    assert (
        client.get("/api/members/mem-rahul/wallet", headers={"Authorization": "Bearer invalid"}).status_code
        == 401
    )


def test_34_overlapping_slots_within_same_offer_rejected(test_env):
    client = test_env["client"]
    ankit_headers = _auth_headers(client, "mem-ankit")
    s1 = now_ist() + timedelta(days=4, hours=2)
    s_overlap = s1 + timedelta(minutes=30)

    res_overlap_create = client.post(
        "/api/offers",
        json={
            "mentor_id": "mem-ankit",
            "title": "Overlap Check",
            "category": "Programming & Development",
            "description": "Should reject overlapping 60-min slots.",
            "level": "Beginner",
            "duration_minutes": 60,
            "credit_cost": 2,
            "slot_start_times": [s1.isoformat(), s_overlap.isoformat()],
        },
        headers=ankit_headers,
    )
    assert res_overlap_create.status_code == 400
    assert "overlap" in res_overlap_create.json()["detail"].lower()

    created = client.post(
        "/api/offers",
        json={
            "mentor_id": "mem-ankit",
            "title": "Clean Slots",
            "category": "Programming & Development",
            "description": "Valid non-overlapping offer.",
            "level": "Beginner",
            "duration_minutes": 60,
            "credit_cost": 2,
            "slot_start_times": [s1.isoformat()],
        },
        headers=ankit_headers,
    )
    assert created.status_code == 201
    offer_id = created.json()["id"]

    res_overlap_add = client.post(
        f"/api/offers/{offer_id}/slots",
        json={"mentor_id": "mem-ankit", "slot_start_times": [s_overlap.isoformat()]},
        headers=ankit_headers,
    )
    assert res_overlap_add.status_code == 409


def test_35_marketplace_multi_word_search_and_all_sort_modes(test_env):
    client = test_env["client"]
    SessionLocal = test_env["SessionLocal"]
    rahul_headers = _auth_headers(client, "mem-rahul")
    ankit_headers = _auth_headers(client, "mem-ankit")

    # Multi-word search spanning mentor name + skill title & whitespace-padded query
    multi = client.get("/api/offers?search=Ankit%20Python").json()
    assert len(multi) >= 1
    assert any(o["mentor_name"] == "Ankit" and "Python" in o["title"] for o in multi)

    padded = client.get("/api/offers?search=%20%20ui%2Fux%20neha%20%20").json()
    assert any(o["mentor_name"] == "Neha" and o["title"] == "UI/UX" for o in padded)

    # Create completed booking + rating so experience & rating sort orderings differ meaningfully
    start_time = now_ist() + timedelta(hours=2)
    off_id, slot_ids = _create_offer_with_custom_slots(
        SessionLocal, "mem-ankit", "AA Top Experience Python", cost=2, duration=60, start_times=[start_time]
    )
    b = client.post(
        "/api/bookings",
        json={"learner_id": "mem-rahul", "offer_id": off_id, "slot_id": slot_ids[0]},
        headers=rahul_headers,
    ).json()

    with SessionLocal() as db:
        slot = db.query(TimeSlot).filter(TimeSlot.id == slot_ids[0]).first()
        slot.start_time = now_ist() - timedelta(minutes=15)
        slot.end_time = now_ist() + timedelta(minutes=45)
        db.commit()

    assert (
        client.post(
            f"/api/bookings/{b['id']}/complete",
            json={"mentor_id": "mem-ankit"},
            headers=ankit_headers,
        ).status_code
        == 200
    )
    assert (
        client.post(
            f"/api/bookings/{b['id']}/rating",
            json={"learner_id": "mem-rahul", "stars": 4, "comment": "Very clear walkthrough"},
            headers=rahul_headers,
        ).status_code
        == 201
    )

    # Rating High -> Low & Low -> High
    r_desc = [o["average_rating"] for o in client.get("/api/offers?sort_by=average_rating&sort_order=desc").json()]
    assert r_desc == sorted(r_desc, reverse=True)
    assert r_desc[0] == 4.0

    r_asc = [o["average_rating"] for o in client.get("/api/offers?sort_by=average_rating&sort_order=asc").json()]
    assert r_asc == sorted(r_asc)

    # Skill title A-Z & Z-A
    titles_asc = [o["title"].lower() for o in client.get("/api/offers?sort_by=title&sort_order=asc").json()]
    assert titles_asc == sorted(titles_asc)
    titles_desc = [o["title"].lower() for o in client.get("/api/offers?sort_by=title&sort_order=desc").json()]
    assert titles_desc == sorted(titles_desc, reverse=True)

    # Mentor name A-Z & Z-A
    mentors_asc = [o["mentor_name"].lower() for o in client.get("/api/offers?sort_by=mentor_name&sort_order=asc").json()]
    assert mentors_asc == sorted(mentors_asc)
    mentors_desc = [o["mentor_name"].lower() for o in client.get("/api/offers?sort_by=mentor_name&sort_order=desc").json()]
    assert mentors_desc == sorted(mentors_desc, reverse=True)

    # Most experienced mentor offers ranked first (Ankit has 1 completed session)
    exp_desc = client.get("/api/offers?sort_by=experience&sort_order=desc").json()
    assert exp_desc[0]["mentor_id"] == "mem-ankit"

    # Invalid sort_by rejected cleanly with 422
    assert client.get("/api/offers?sort_by=sql_injection").status_code == 422

