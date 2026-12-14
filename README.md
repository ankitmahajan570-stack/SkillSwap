# SkillSwap — Peer Skill Exchange & Time-Credit Platform

**Learn Together. Teach Together. Grow Together.**

SkillSwap is a full-stack campus peer-to-peer skill exchange platform built with **React + TypeScript + Vite + Tailwind CSS** on the frontend and **Python 3 + FastAPI + SQLAlchemy + SQLite** on the backend.

- **Developed by Student** · **College Roll No**: `2601040076`
- All timestamps, booking overlap checks, cancellation refund cutoffs, and session completions operate consistently in the **Asia/Kolkata (IST)** timezone.

---

## Architecture & Project Structure

```
skillswap/
├── backend/
│   ├── app/
│   │   ├── api/routes.py               # REST API endpoints (/api/*)
│   │   ├── services/
│   │   │   ├── auth_service.py         # Salted scrypt passwords, HMAC-SHA256 Bearer auth & ownership checks
│   │   │   ├── booking_service.py      # Atomic bookings, 5 validations, refunds, completion
│   │   │   ├── marketplace_service.py  # Search, filter, sort, offer & slot management
│   │   │   ├── rating_service.py       # Post-completion 1-5 star ratings & summaries
│   │   │   ├── wallet_service.py       # Ledger invariant & summary calculations
│   │   │   ├── analytics_service.py    # Stats, mentor profiles, leaderboards, recommendations
│   │   │   ├── achievement_service.py  # Milestone badges & progress calculation
│   │   │   ├── notification_service.py # Persistent member notifications
│   │   │   ├── message_service.py      # Booking-scoped learner-mentor chat
│   │   │   └── exceptions.py           # Centralized domain error classes
│   │   ├── utils/time_utils.py         # Asia/Kolkata (IST) timezone helpers
│   │   ├── categories_data.py          # 20 categories + image/icon metadata
│   │   ├── database.py                 # SQLAlchemy engine, SQLite WAL & FK pragmas
│   │   ├── migrations.py               # Non-destructive schema migration checks
│   │   ├── models.py                   # 12 ORM tables + constraints & partial unique indexes
│   │   ├── schemas.py                  # Pydantic v2 validation schemas
│   │   ├── seed.py                     # 5 demo members (10 credits) + 32 offers + 7-day IST slots
│   │   └── main.py                     # FastAPI app, lifespan, CORS, security headers, error handlers
│   ├── tests/test_skillswap.py         # Automated pytest suite (33 tests)
│   └── requirements.txt
├── public/                             # Static category & hero images bundled for production
├── src/
│   ├── components/                     # Layout, AuthModal, ToastBanner, ConfirmDialog, BookingChatModal
│   ├── pages/                          # Home, Dashboard, Marketplace, OfferDetails, Wallet, Sessions, MentorDesk, Calendar, Leaderboard, Profile, About
│   ├── services/api.ts                 # Typed REST client with memory-only Bearer session handling
│   ├── utils/formatters.ts             # IST date/time formatters
│   ├── types.ts                        # Domain types & COLLEGE_ROLL_NUMBER (2601040076)
│   └── App.tsx
├── server.ts                           # Unified dev/prod Express gateway + Python FastAPI runner
├── render.yaml                         # Render Web Service + Persistent Disk blueprint
├── vercel.json                         # Vercel SPA deployment configuration
└── package.json
```

---

## Core Business Rules Enforced on the Python Backend

1. **Credit Wallet & Ledger Consistency**:
   - Every member starts with `10` credits.
   - `wallet.balance == starting_credits + SUM(transactions.amount)` is verified on every mutation.
   - Credits are debited at booking time (`BOOKING`) and transferred to the mentor **only after** session completion (`EARNING`).
2. **Five Mandatory Booking Validations**:
   - **Insufficient Credits**: Rejected if `wallet.balance < offer.credit_cost`.
   - **Slot Unavailable**: Rejected if slot is already booked or in the past.
   - **Max Active Bookings**: Rejected if learner already holds `3` `BOOKED` sessions.
   - **Time Overlap**: Rejected if `[new_start, new_end)` overlaps any existing `BOOKED` session.
   - **Self Booking**: Mentors cannot book their own offers.
   - **Concurrency Safety**: SQLite `BEGIN IMMEDIATE` + atomic conditional slot update + partial unique index `uq_bookings_active_slot` prevents double booking.
3. **Cancellation Refunds**:
   - `>= 2 hours` before start: `100%` credit refund.
   - `< 2 hours` before start: `50%` integer floor refund (`cost // 2`).
   - Frees the time slot immediately for re-booking.
4. **Ratings & Mentor Desk**:
   - Mentors can create offers with future IST slots, add/remove open slots on existing offers, edit offer details, and delete offers without booking history.
   - Only `BOOKED` sessions past their `start_time` can be marked `COMPLETED` by the owning mentor.
   - Only `COMPLETED` sessions can be rated once (`1–5` stars), recalculating offer average rating and review distribution.

---

## Local Development

### 1. Python Backend Standalone
```bash
cd backend
python3 -m pip install -r requirements.txt
python3 -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
Swagger API documentation is available at `/docs`.

### 2. Run Automated Tests (pytest)
```bash
python3 -m pytest -v backend/tests/test_skillswap.py
```

### 3. Unified Frontend + Backend Server
```bash
npm install
npm run dev
```
This starts Express + Vite on `http://localhost:3000`, automatically spawns the Python FastAPI server on port `8001` (configurable via `PYTHON_PORT`), and proxies `/api/*`, `/docs`, and `/openapi.json` requests to it.

To test production mode locally:
```bash
npm run build
NODE_ENV=production npm start
```

---

## Public Deployment Guide (Render + Vercel)

> **Important**: Never store the SQLite database on an ephemeral container filesystem in production. Use the Persistent Disk defined in `render.yaml` so all bookings, wallets, and offers survive redeploys and restarts.

### Step 1: Deploy Python Backend on Render (`render.yaml`)
1. Push this repository to GitHub (SQLite `*.db` files are ignored via `.gitignore`).
2. Create a new **Blueprint** or **Web Service** on [Render](https://render.com) connected to your GitHub repo (`render.yaml` preconfigures Root Directory `backend`, Persistent Disk `/var/data`, and `SKILLSWAP_DATA_DIR=/var/data`).
3. Set `CORS_ORIGINS` to your deployed frontend URL (e.g., `https://your-skillswap.vercel.app`), set a strong `SKILLSWAP_SECRET_KEY`, and set `SKILLSWAP_DEMO_MODE=false` for public production deployments.
4. Deploy and verify `https://your-backend.onrender.com/api/health` returns `200 OK`.

### Step 2: Deploy Frontend on Vercel (`vercel.json`)
1. Import the repository root on [Vercel](https://vercel.com) (`vercel.json` preconfigures `npm run build` and `dist`).
2. Set Environment Variable:
   - `VITE_API_BASE_URL=https://your-backend.onrender.com`
3. Deploy and verify Marketplace, Wallet, Bookings, Mentor Desk, and `/docs` connectivity.
