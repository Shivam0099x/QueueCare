# QueueCare — Clinic Appointment & Live Queue Platform

> **Healthcare that feels like a warm welcome.**  
> A full-stack, mobile-first clinic appointment booking, front-desk queue management, and real-time consultation platform built for small clinics and campus health centres.

QueueCare eliminates paper registers, double-booking races, and waiting-room guesswork. Patients book atomic time slots, check in on arrival, and watch their live queue position and honest wait-time range update in real time—without refreshing—while reception and doctors coordinate walk-ins, priorities, and delays from dedicated operational workspaces.

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Architecture & Core Guarantees](#architecture--core-guarantees)
- [Project Structure](#project-structure)
- [Getting Started (Local Development)](#getting-started-local-development)
- [Environment Variables](#environment-variables)
- [Seeding & Demo Scripts](#seeding--demo-scripts)
- [Testing & Verification](#testing--verification)
- [HTTP API Reference](#http-api-reference)
- [Real-Time Layer (Socket.IO)](#real-time-layer-socketio)
- [Background Jobs](#background-jobs)
- [Design System & Themes](#design-system--themes)
- [Documentation Index](#documentation-index)

---

## Features

### Patient Experience
- **Minimal-Friction Auth:** Register or sign in with name, phone or email, and password—zero unnecessary onboarding clutter.
- **4-Step Linear Booking Flow:** Choose clinic → Choose doctor → Choose clinic-local date & time slot (14-day rolling window) → Confirm visit category (`general`, `pregnancy`, `child`, `follow_up`, `other`) and optional short note.
- **Atomic Slot Reservation & Idempotency:** Concurrent requests for the same slot resolve deterministically (`201` for the winner, `409 SLOT_TAKEN` for others), with `Idempotency-Key` protection against duplicate submissions on retries.
- **Self-Service Check-In & Running Late:** Check in up to 60 minutes before start time to receive an atomic sequential token (`#08`), or send a one-tap `+10 min` running-late notice before check-in.
- **Atomic Reschedule & Cutoff-Aware Cancel:** Rescheduling reserves the new slot *before* releasing the old one inside a single MongoDB transaction. Self-cancellation is allowed up to 30 minutes before start time.
- **Live Queue Tracker:** Shows only the patient's own token, position, and an honest 5-minute wait range (e.g., `about 15–20 min`, or `Any moment now` when next) updated automatically over Socket.IO, plus doctor delay alerts and a high-contrast **"It's your turn"** call state.
- **Calm Warmth Layer:** Time-of-day personalised greetings, guided 30-second breathing visualiser, contextual waiting/after-visit tips, in-app notifications (`reminder_24h`, `reminder_1h`, `leave_now`, `doctor_delay`, `patient_called`), and post-visit 1–5 rating feedback.
- **Adaptive & Maternity Themes:** User-selectable themes (`Auto`, `Soft`, `Calm`, `Bright`, `Maternity`), automatically applying the rose **Maternity** look on pregnancy visits when set to `Auto`.

### Reception Front-Desk Workspace
- **Multi-Doctor Live Queue View:** Filter today's queue by doctor (`In consultation` pinned card + ordered waiting/skipped entries) with mobile and desktop two-column layouts.
- **Booked Arrivals Check-In:** Search/filter today's scheduled appointments, see `+10m late note` badges, and check patients in with one click.
- **Walk-In Issuance:** Issue an atomic sequential token for unregistered or linked registered walk-in patients (via bottom sheet on mobile or slide-over drawer on desktop), with optional urgent priority flag.
- **Audited Queue Controls:** Mark/clear `Priority`, `Skip` (5–60 min with automatic return), `Reorder` within the same priority band (optimistic concurrency via `expectedVersion`), `No-show`, and `Cancel`—each recorded in an immutable audit log (`queueAudits`) with a required reason.

### Doctor Workspace
- **Single-Action Queue Progression:** `Call next patient` (optimistic `expectedVersion` lock) → `Start consultation` (tracks `startedAt`) → `Complete consultation` (records `actualDurationMinutes` to refine rolling average wait estimates).
- **Delay & Break Controls:** Announce running late (`0–120` min) or a scheduled break (`breakUntil`), automatically recalculating wait estimates and sending kind `doctor:delay` updates to waiting patients.
- **Privacy by Design:** Staff views never display patient gender or date of birth.

---

## Tech Stack

### Frontend (`client/`)
| Technology | Version / Notes |
|---|---|
| **React** | `^19.1.0` with TypeScript (`~5.8.3`) |
| **Vite** | `^6.3.5` (dev proxy for `/api`, `/health`, `/socket.io`) |
| **Tailwind CSS** | `^4.1.8` (`@tailwindcss/vite`) with CSS custom property themes |
| **React Router** | `^7.6.2` (SPA routing + `vercel.json` rewrite) |
| **Socket.IO Client** | `^4.8.4` |
| **Luxon** | `^3.7.2` (clinic-timezone date/time formatting) |

### Backend (`server/`)
| Technology | Version / Notes |
|---|---|
| **Runtime & Framework** | Node.js `>=22`, Express `^5.2.1`, strict TypeScript `^5.9.3` |
| **Database** | MongoDB via Mongoose `^9.1.0` (requires Replica Set for ACID transactions) |
| **Real-Time** | Socket.IO `^4.8.4` |
| **Background Jobs** | BullMQ `^6.7.10` + Redis (`ioredis` / `redis`) with durable Mongo-backed in-process fallback |
| **Validation** | Zod `^4.2.1` on every body, query, and path param |
| **Security & Auth** | `jsonwebtoken` (15m access JWT), `bcrypt` (cost 12), rotating 256-bit HttpOnly refresh cookies, `helmet`, `cors`, `express-rate-limit` |
| **Time & Logging** | `luxon` (UTC storage + IANA clinic timezones), `pino` (structured logs + `X-Request-Id`) |
| **Testing** | Vitest `^4.0.15`, Supertest `^7.1.4` |

---

## Architecture & Core Guarantees

1. **Defence-in-Depth Booking Atomicity:**
   - Every booking transaction increments `users.bookingLockVersion` to serialize same-patient concurrent requests and prevent overlapping or same-day/same-doctor duplicate bookings.
   - Conditional atomic slot reservation (`{ _id: slotId, status: 'available' }` → `status: 'booked'`).
   - Partial unique MongoDB indexes (`appointments_active_slot_unique`, `appointments_patient_doctor_day_unique`) enforce uniqueness at the storage engine level.
   - Retries transient transaction conflicts up to 5 times with jitter; distinct-patient losers cleanly map to `409 SLOT_TAKEN`.

2. **Deterministic Server-Side Queue Ordering:**
   - Serialized per `(doctorId, localDate)` via `$inc` on `queueDays.mutationNonce` and monotonic `version`.
   - Ordering comparator:
     1. `priority === true` first
     2. **Effective time** (`slot.startAt` for on-time scheduled check-ins within `LATE_GRACE_MINUTES`, `checkedInAt` for walk-ins or late check-ins, `max(checkedInAt, slot.startAt + lateNoticeMinutes)` when running-late notice was sent, `max(originalEffectiveAt, skipUntil)` on skip return)
     3. Lower `tokenNumber` (generated atomically via `$inc` on `queueDays.nextToken`), then `_id`.
   - Manual reorders (`manualRank`) are constrained strictly within the entry's priority band.

3. **Transactional Outbox & Anti-Flicker Real-Time Updates:**
   - Mutations write `outboxEvents` inside the same MongoDB transaction—Socket.IO never emits before commit.
   - An outbox dispatcher (`500ms` poll) emits events in version order per queue day.
   - Clients maintain a per-`(doctorId, localDate)` `queueVersion` high-water mark, discarding stale events and refreshing from REST snapshots on reconnect or tab visibility change.

4. **Single-Flight Cross-Tab Auth & Refresh Rotation:**
   - Access tokens are stored in memory only; refresh tokens live in `HttpOnly` rotating cookies (`path: '/api/v1/auth'`, CSRF-guarded via `X-Refresh-Request: 1`).
   - On page reload, `AuthContext` restores the session through a module-level single-flight promise before route guards redirect.
   - Concurrent `401` retries and multi-tab refreshes coordinate via a `localStorage` lock + `BroadcastChannel` (`queuecare_auth`) so two tabs do not trigger refresh-token reuse revocation (`401 TOKEN_REUSED`).

---

## Project Structure

```text
techstack-wars/
├── client/                         # React + Vite + Tailwind frontend
│   ├── public/                     # PWA manifest, favicon, app icons (32..512px)
│   ├── src/
│   │   ├── api/                    # Fetch wrapper (single-flight refresh) & typed endpoints
│   │   ├── assets/illustrations/   # Theme-aware inline SVG illustrations
│   │   ├── components/             # Layouts, UI primitives, Visit & Reception modal/sheets
│   │   ├── context/                # AuthContext, CatalogContext, SocketContext
│   │   ├── pages/                  # Patient (A1–A17, M1–M3), Reception (B1–B8), Doctor (C1–C5)
│   │   ├── types/                  # API & Socket TypeScript contracts
│   │   └── utils/                  # Error mapping, Luxon clinic-time formatters
│   ├── index.html
│   ├── vercel.json                 # SPA fallback rewrite to /index.html
│   └── vite.config.ts              # Local dev proxy (/api, /health, /socket.io)
├── server/                         # Node.js + Express + TypeScript backend
│   ├── scripts/                    # seed, seed-slots, concurrency-demo, queue-demo, demo-smoke
│   ├── src/
│   │   ├── config/                 # Zod-validated env, Mongoose replica-set helper, Redis
│   │   ├── controllers/            # Thin HTTP request/response mappers
│   │   ├── jobs/                   # DurableScheduler (BullMQ / in-process) & job handlers
│   │   ├── middleware/             # Auth JWT, RBAC, Zod validate, rateLimit, requestId, error
│   │   ├── models/                 # 18 Mongoose schemas + partial unique & TTL indexes
│   │   ├── routes/                 # health, auth, appointments, queue, management, experience
│   │   ├── seed/                   # Demo & minimal concurrency seeders
│   │   ├── services/               # All booking, queue, outbox, availability, experience logic
│   │   ├── sockets/                # Authenticated Socket.IO server & role-scoped rooms
│   │   ├── templates/              # Warm in-app notification templates
│   │   ├── utils/                  # AppError, Pino logger, Luxon time helpers
│   │   ├── validators/             # Strict Zod schemas
│   │   ├── app.ts                  # Express app wiring
│   │   └── start.ts                # Process entrypoint & graceful shutdown
│   └── tests/                      # Unit & integration Vitest suite
├── PROJECT.md                      # Product requirements & USP specification
├── RULES.md                        # Backend contract (schemas, endpoints, sockets, state machines)
├── BUILD.md                        # Implementation chunks & milestones
├── UI.md                           # Design tokens, WCAG AA contrast, screen specs
├── STITCH_PROMPTS.md               # Screen prompts for Google Stitch
└── fix.md                          # UI polish & desktop responsiveness brief
```

---

## Getting Started (Local Development)

### Prerequisites
- **Node.js** `>= 22` and **npm**
- **MongoDB Replica Set** (MongoDB Atlas URI or a local MongoDB instance initialized with `--replSet rs0`, required for ACID transactions)
- **Redis** *(optional)* — if omitted, the durable scheduler automatically runs in `in_process` mode using Mongo `scheduledJobs` + `jobLeases`

### 1. Backend Setup (`server/`)

```bash
cd server
npm ci
cp .env.example .env
```

Edit `server/.env`:
- Set `MONGO_DB_ATLAS` to your Atlas URI or local replica set (e.g., `mongodb://127.0.0.1:27017/queuecare?replicaSet=rs0&directConnection=true`).
- Set `JWT_ACCESS_SECRET` to a random string of **at least 32 characters**.
- Set `DEMO_SEED_PASSWORD` (at least 10 characters) if you plan to run the demo seed script.

Build check and start the API server:

```bash
npm run typecheck
npm run dev
```

Verify health at `http://localhost:4000/health` (returns `{ status: "ok", mongo: "up", schedulerMode, redis }`).

### 2. Frontend Setup (`client/`)

In a second terminal:

```bash
cd client
npm ci
cp .env.example .env
npm run dev
```

Open `http://localhost:5173`. In local development, Vite proxies `/api`, `/health`, and `/socket.io` directly to `http://localhost:4000` when `VITE_API_BASE_URL` is left unset.

### 3. Production Build

```bash
# Backend
cd server && npm run build && npm start

# Frontend
cd client && npm run build
```

For separate-origin production deployments (e.g., Vercel frontend + separate API host):
- Set `VITE_API_BASE_URL` on the client to the API origin.
- Set `CORS_ORIGINS` on the server to the exact frontend origin(s) (comma-separated).
- `client/vercel.json` is preconfigured to rewrite SPA routes (`/queue`, `/profile`, `/reception`, `/doctor`, etc.) to `/index.html`.
- *(Cross-site cookie note: `server/src/controllers/auth.ts` currently sets refresh cookies with `sameSite: 'lax'`. If deploying frontend and backend on different top-level domains rather than behind one reverse proxy, update `sameSite` to `'none'` with `secure: true`.)*

---

## Environment Variables

### Server (`server/.env`)

| Variable | Required | Default | Description |
|---|---|---|---|
| `NODE_ENV` | Yes | — | `development`, `test`, or `production` |
| `PORT` | No | `4000` | HTTP + Socket.IO server port |
| `MONGO_DB_ATLAS` | Yes | — | MongoDB replica-set connection URI (`mongodb://` or `mongodb+srv://`) |
| `JWT_ACCESS_SECRET` | Yes | — | Secret for signing 15m access JWTs (min 32 chars) |
| `CORS_ORIGINS` | Yes | — | Comma-separated exact HTTP origins (e.g. `http://localhost:5173`) |
| `REDIS_URL` | No | — | Optional Redis URI (`redis://` / `rediss://`); enables BullMQ mode |
| `PUBLIC_BASE_URL` | No | — | Exact public origin of the API |
| `LOG_LEVEL` | No | `info` | Pino log level (`fatal\|error\|warn\|info\|debug\|trace`) |
| `SLOT_WINDOW_DAYS` | No | `14` | Rolling day window for materialised slots |
| `SELF_CANCEL_CUTOFF_MINUTES` | No | `30` | Cutoff window before start time for patient self-cancel |
| `LATE_GRACE_MINUTES` | No | `10` | Scheduled check-in grace window to retain slot start priority |
| `NO_SHOW_GRACE_MINUTES` | No | `15` | Grace window past start before stale cleanup marks `no_show` |
| `HOLD_TTL_MINUTES` | No | `5` | Expiration window for `held` slots |
| `DEFAULT_TRAVEL_MINUTES` | No | `10` | Fallback travel time for `leave_now` alerts |
| `JOB_POLL_SECONDS` | No | `30` | Scheduler poll interval |
| `JOB_LEASE_SECONDS` | No | `120` | Distributed lease duration in `jobLeases` |
| `DEMO_SEED_PASSWORD` | For seeding | — | Password (min 10 chars) assigned to seeded demo accounts |

### Client (`client/.env`)

| Variable | Required | Default | Description |
|---|---|---|---|
| `VITE_API_BASE_URL` | No | `""` (Vite proxy) | Backend base URL when not served/proxied from the same origin |

---

## Seeding & Demo Scripts

Run from `server/`:

```bash
# Populate QueueCare Demo Clinic, 3 doctors, weekly templates, tips, near-term slots, and demo users
DEMO_SEED_PASSWORD="your-demo-password-123" npm run seed

# Materialise slots for the next SLOT_WINDOW_DAYS across active doctors
npm run seed:slots
```

**Seeded Demo Accounts** (all share `DEMO_SEED_PASSWORD`):
- **Clinic Admin:** `admin@queuecare.demo`
- **Receptionist:** `reception@queuecare.demo`
- **Doctors:** `asha@queuecare.demo`, `vivek@queuecare.demo`, `farah@queuecare.demo`
- **Patients:** `aarav@queuecare.demo`, `maya@queuecare.demo`, `riya@queuecare.demo`

### Proof & Demo Harnesses

These scripts spin up an isolated temporary database, run end-to-end assertions, and drop the temporary database afterwards:

| Command | What It Verifies |
|---|---|
| `npm run demo:concurrency` | Fires `DEMO_REQUESTS` (default `20`, range `2–100`) parallel authenticated booking requests for the same slot and asserts **1** `201` winner and **19** `409 SLOT_TAKEN` conflicts. |
| `npm run demo:queue` | Verifies mixed scheduled + walk-in effective-time queue ordering and reception priority promotion with server-computed positions. |
| `npm run demo:smoke` | Runs the full live flow: 2 patients race for 1 slot → winner checks in → doctor calls next (`call-next`) → patient receives `queue:position` and `patient:called` via Socket.IO. |

---

## Testing & Verification

### Backend Tests (Vitest)
Set `TEST_MONGO_URI` in your shell to an isolated MongoDB replica-set database URI before running integration tests:

```bash
cd server
npm test
```

Includes unit and integration suites in `server/tests/`:
- `env.test.ts`, `http.test.ts`, `availabilityTime.test.ts`, `queueOrder.test.ts`, `transaction.test.ts`
- `integration/booking.test.ts`, `integration/queueAndChanges.test.ts`, `integration/managementExperienceJobs.test.ts`, `integration/scheduler.test.ts`

### Typechecking

```bash
cd server && npm run typecheck
cd client && npm run typecheck
```

---

## HTTP API Reference

All endpoints below are prefixed with `/api/v1` except `GET /health`. Error responses use the envelope:
`{ "error": { "code": "...", "message": "...", "details"?: ... }, "requestId": "uuid" }`.

### Health & Authentication
| Method & Path | Access | Notes |
|---|---|---|
| `GET /health` | Public | Returns `{ status, mongo, schedulerMode, redis }` (`503` if Mongo is down) |
| `POST /api/v1/auth/register` | Public (rate-limited: 5 / 15m) | `{ name, email?, phone?, password }` → `201 { user, accessToken }` + refresh cookie |
| `POST /api/v1/auth/login` | Public (rate-limited: 5 / 15m) | `{ contact, password }` → `200 { user, accessToken }` + refresh cookie |
| `POST /api/v1/auth/refresh` | Refresh cookie + `X-Refresh-Request: 1` (20 / 15m) | Rotates refresh token family → `200 { accessToken }` |
| `POST /api/v1/auth/logout` | Refresh cookie or Bearer | Revokes token family/version and clears cookie → `200 { loggedOut: true }` |
| `GET /api/v1/me` | `patient`, `receptionist`, `doctor`, `clinic_admin` | Returns caller's full profile |
| `PATCH /api/v1/me` | `patient`, `receptionist`, `doctor`, `clinic_admin` | Update contact/preferences (staff restricted to name/contact) |

### Discovery, Clinics, Doctors & Availability
| Method & Path | Access | Notes |
|---|---|---|
| `GET /api/v1/clinics` | Public | Cursor-paginated active clinics (`limit`, `cursor`) |
| `GET /api/v1/clinics/:clinicId/doctors` | Public | Cursor-paginated active doctors at clinic |
| `GET /api/v1/doctors/:doctorId/slots` | Public | Available future slots (`?from=YYYY-MM-DD&to=YYYY-MM-DD`, max 14 days) |
| `POST /api/v1/clinics` | `clinic_admin` | Bootstrap clinic (development/test bootstrap only) |
| `PATCH /api/v1/clinics/:clinicId` | `clinic_admin` (own clinic) | Update clinic details (`timezone` immutable once slots exist) |
| `POST /api/v1/clinics/:clinicId/staff` | `clinic_admin` (own clinic) | Provision `receptionist`, `doctor`, or `clinic_admin` account |
| `POST /api/v1/clinics/:clinicId/doctors` | `clinic_admin` (own clinic) | Link doctor profile to an unlinked doctor user |
| `PATCH /api/v1/doctors/:doctorId` | `clinic_admin`, `doctor` (own limited) | Update profile or active status |
| `PUT /api/v1/doctors/:doctorId/availability/templates` | `clinic_admin`, `doctor` (own) | Replace weekly availability intervals |
| `PUT /api/v1/doctors/:doctorId/availability/overrides/:date` | `clinic_admin`, `doctor` (own) | Set `closed` or `extra_hours` override for `YYYY-MM-DD` |
| `POST /api/v1/doctors/:doctorId/slots/generate` | `clinic_admin`, `doctor` (own) | Materialise slots for `{ from, to }` |

### Appointments
| Method & Path | Access | Notes |
|---|---|---|
| `POST /api/v1/appointments` | `patient` | Requires `Idempotency-Key` header; `{ slotId, visitCategory?, reason? }` → `201` |
| `GET /api/v1/appointments` | `patient` (self), `receptionist`/`clinic_admin` (clinic), `doctor` (own) | Filter by `status`, `from`, `to`, `patientId`, `cursor`, `limit` |
| `GET /api/v1/appointments/:id` | `patient` (self), `receptionist`/`clinic_admin` (clinic), `doctor` (own) | Single appointment projection |
| `POST /api/v1/appointments/:id/cancel` | `patient` (self), `receptionist`, `clinic_admin` | `{ reason? }` (reason required for staff override; `403 CUTOFF_PASSED` inside 30m for patients) |
| `POST /api/v1/appointments/:id/reschedule` | `patient` (self), `receptionist`, `clinic_admin` | Requires `Idempotency-Key` header; `{ newSlotId }` (while `booked` only) |
| `POST /api/v1/appointments/:id/check-in` | `patient` (self), `receptionist`, `clinic_admin` | Assigns atomic `tokenNumber` & creates `waiting` queue entry |

### Live Queue & Doctor Status
| Method & Path | Access | Notes |
|---|---|---|
| `GET /api/v1/me/queue` | `patient` | `?appointmentId=...` → own `tokenNumber`, `status`, `position`, `estimate`, `queueVersion` |
| `GET /api/v1/doctors/:doctorId/queue` | `doctor` (own), `receptionist`, `clinic_admin` | `?date=YYYY-MM-DD` → full staff queue snapshot |
| `GET /api/v1/clinics/:clinicId/reception/queue` | `receptionist`, `clinic_admin` | `?date=...&doctorId=...` → queue snapshots across clinic doctors |
| `POST /api/v1/clinics/:clinicId/walk-ins` | `receptionist`, `clinic_admin` | `{ doctorId, name, phone?, patientId?, priority? }` → `201` |
| `POST /api/v1/doctors/:doctorId/call-next` | `doctor` (own), `receptionist` | `{ expectedVersion }` → transitions top waiting entry to `called` (`409 QUEUE_CHANGED` on stale version) |
| `POST /api/v1/queue-entries/:id/start` | `doctor` (own) | Moves `called` → `in_consultation` |
| `POST /api/v1/queue-entries/:id/complete` | `doctor` (own) | Moves `in_consultation` → `done`, computes `actualDurationMinutes` |
| `POST /api/v1/queue-entries/:id/priority` | `receptionist`, `doctor` (own) | `{ priority: boolean, reason: string }` |
| `POST /api/v1/queue-entries/:id/skip` | `receptionist`, `doctor` (own) | `{ minutes: 1..60, reason: string }` |
| `POST /api/v1/queue-entries/:id/reorder` | `receptionist`, `doctor` (own) | `{ position: int >= 1, reason: string, expectedVersion: int }` (within priority band) |
| `POST /api/v1/queue-entries/:id/no-show` | `receptionist`, `doctor` (own) | `{ reason: string }` |
| `POST /api/v1/queue-entries/:id/cancel` | `receptionist`, `clinic_admin` | `{ reason: string }` (also cancels linked scheduled appointment) |
| `PATCH /api/v1/doctors/:doctorId/status` | `doctor` (own), `clinic_admin` | `{ delayMinutes?: 0..120, breakUntil?: ISO \| null }` |

### Patient Experience, Notifications & Feedback
| Method & Path | Access | Notes |
|---|---|---|
| `GET /api/v1/experience` | `patient` | `?appointmentId?` → `{ themeKey, greeting, toneVariant, tipCategories, clinicLocalTime, themeSource }` |
| `GET /api/v1/tips` | `patient` | `?context=waiting\|after_visit\|general\|breathing\|what_to_expect&appointmentId?` |
| `GET /api/v1/notifications` | `patient` | Cursor-paginated personal in-app alerts |
| `POST /api/v1/notifications/:id/read` | `patient` (self) | Marks alert as read |
| `POST /api/v1/appointments/:id/running-late` | `patient` (self) | `{ minutes: 10 }` once before check-in & scheduled start |
| `POST /api/v1/appointments/:id/feedback` | `patient` (self) | `{ rating: 1..5 }` on `completed` visits only → `201` |

---

## Real-Time Layer (Socket.IO)

Connections authenticate during the handshake via `auth: { token: accessToken }` (validated against user `active`, `tokenVersion`, `role`, and clinic status).

### Rooms (Server-Assigned)
- `user:{userId}` — all authenticated users (personal queue/appointment updates)
- `doctor:{doctorId}:queue` — owning doctor and same-clinic `receptionist`/`clinic_admin`
- `clinic:{clinicId}:reception` — same-clinic `receptionist`/`clinic_admin`

### Events (Server → Client)
| Event | Target Rooms | Payload Highlights |
|---|---|---|
| `queue:updated` | Doctor & Reception rooms | `{ doctorId, localDate, queueVersion, asOf, orderPolicy, entries, current? }` |
| `queue:position` | Affected patient `user:{id}` | `{ doctorId, localDate, queueVersion, asOf, appointmentId?, queueEntryId, tokenNumber, status, position?, estimate? }` |
| `patient:called` | Called patient `user:{id}` | `{ doctorId, localDate, queueVersion, asOf, appointmentId?, queueEntryId, tokenNumber, message }` |
| `appointment:updated` | Owner `user:{id}` | `{ appointmentId, clinicId, doctorId, slotId, startAt, endAt, status, visitCategory }` |
| `doctor:delay` | Doctor/Reception & waiting patients | Staff: `{ doctorId, localDate, queueVersion, delayMinutes, breakUntil? }`; Patient: `{ doctorId, localDate, queueVersion, message }` |

---

## Background Jobs

Managed by `DurableScheduler` (`server/src/jobs/scheduler.ts`) using **BullMQ + Redis** when `REDIS_URL` is configured, or an automatic **lease-locked in-process runner** backed by MongoDB `scheduledJobs` and `jobLeases`:

| Job Kind | Cadence | Purpose |
|---|---|---|
| `slotGeneration` | Daily | Materialises rolling 14-day slots from doctor templates & overrides without overwriting booked slots |
| `reminder` | Every minute | Inserts idempotent `reminder_24h` and `reminder_1h` notifications |
| `leaveNow` | Every minute | Sends `leave_now` alert when projected start (accounting for doctor delay/break) is within user's `travelMinutes` |
| `staleCleanup` | Every minute | Releases expired `held` slots; marks un-checked-in `booked` visits past grace as `no_show` |
| `skipReturn` | Every minute | Automatically returns `skipped` queue entries to `waiting` once `skipUntil` is reached |
| `queueHousekeeping` | Every minute (for prior local dates) | Closes past `QueueDay` records and marks remaining `waiting`/`called` entries as `no_show` |

---

## Design System & Themes

Defined in `client/src/index.css` and documented in [UI.md](file:///c:/competitons/techstack-wars/UI.md) (WCAG AA verified contrast ratios, `Plus Jakarta Sans` typography, `tabular-nums` for tokens and times, minimum `44×44px` tap targets, and `prefers-reduced-motion` support):

| Theme Key | Background | Primary | Accent Tint | Usage |
|---|---|---|---|---|
| `soft` *(default)* | `#FAF8F5` | `#1E6B52` | `#E6F2ED` | Default warm botanical patient look |
| `calm` | `#F4F7FA` | `#1B5E8A` | `#E3EFF8` | Cool slate-blue patient option |
| `bright` | `#FFFDF7` | `#0E6B6B` | `#E2F4F3` | Warm sunlit teal patient option |
| `maternity` | `#FDF8F6` | `#9B3D57` | `#FBE9EE` | Baby-friendly rose theme (auto-applied on `pregnancy` visits when set to `Auto`) |
| `staff` | `#F4F7FA` | `#1B5E8A` | `#E3EFF8` | Neutral clinical operations palette for Reception & Doctor |

Inline theme-aware SVG illustrations live in `client/src/assets/illustrations/` (welcome desk, home hero, empty appointments, empty alerts, check-in doorway, called doorway, calm waiting breathing rings, post-visit thank-you, maternity cradle, and quiet staff queue).

---

## Documentation Index

- [PROJECT.md](file:///c:/competitons/techstack-wars/PROJECT.md) — Product vision, USP, requirements, and demo scenario
- [RULES.md](file:///c:/competitons/techstack-wars/RULES.md) — Backend contract (schemas, indexes, state machines, API, Socket.IO, RBAC)
- [BUILD.md](file:///c:/competitons/techstack-wars/BUILD.md) — Chunked implementation plan and milestones
- [UI.md](file:///c:/competitons/techstack-wars/UI.md) — UI architecture, WCAG AA tokens, screen inventory, and error matrix
- [STITCH_PROMPTS.md](file:///c:/competitons/techstack-wars/STITCH_PROMPTS.md) — Google Stitch mobile/tablet prompts across Patient, Reception, Doctor, and Maternity flows
- [server/README.md](file:///c:/competitons/techstack-wars/server/README.md) — Quick backend setup and script notes
