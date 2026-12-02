# PROJECT.md — Clinic Appointment & Live Queue System

> Source of truth for *what* we are building and *why*.
> The agent reads this first, then produces `BUILD.md` (chunked plan) and `RULES.md` (API endpoints, DB schema, conventions).
> Scope of this phase: **backend only.** Frontend requirements are recorded in Section 14 so the backend supports them, but no UI code is written yet.

---

## 1. Overview

Small clinics and campus health centres manage appointments through phone calls and paper registers. As a result:

- Patients cannot estimate their waiting time.
- Staff struggle with walk-ins and cancellations.
- Duplicate bookings create confusion.

We are building a web platform where patients book, cancel and reschedule appointments, check in, and follow a **live queue** with an estimated wait. Reception manages walk-ins and the queue. Doctors call the next patient and complete consultations.

This is a **hackathon MVP**. Priorities: correctness of booking and queue logic, a flawless live demo, clean structure that a judge can read and probe.

## 2. Product Vision and USP

**Working USP (to be refined):** *Healthcare that feels like a warm welcome.*

Alternatives for the team to pick from:
- "Care that greets you by name."
- "Skip the waiting-room worry. Feel cared for from the first tap."
- "A clinic visit that feels looked after."

Everything the patient sees should make them feel welcome, calm and cared for. The backend supports this with:
- Personalised, context-aware experience configuration (theme, greeting, tips) returned by the API (Section 9).
- Honest, reassuring wait information and proactive, kind notifications (Sections 7 and 10).

## 3. Users and Roles

| Role | Description | Main needs |
|---|---|---|
| `patient` | Student, staff member or member of the public | Register, book, cancel, reschedule, check in, see live queue position and wait estimate |
| `receptionist` | Front-desk staff of one clinic | Check patients in, add walk-ins, manage queue, handle cancellations/no-shows |
| `doctor` | Practitioner at one clinic | See own queue, call next patient, complete consultation, manage own availability |
| `clinic_admin` | Manages one clinic | Clinic/doctor profiles, schedules, staff accounts |

Role-based access control (RBAC) is mandatory on every endpoint and every socket room.

## 4. MVP Scope — Must Ship

1. Patient registration and login
2. Clinic/doctor profile with available appointment slots
3. Book, cancel and reschedule appointments
4. Reception dashboard for walk-ins and queue management
5. Live queue number and estimated waiting status for patients
6. Doctor dashboard to call the next patient and mark consultation complete

### Out of scope for MVP
Payments, video consultations, prescriptions and medical records, insurance, multi-branch billing, native mobile apps.

## 5. Tech Stack and Constraints

- **Runtime:** Node.js (LTS), Express
- **Frontend (later):** React, mobile-first
- **Database:** MongoDB (Mongoose). Must be "ready for" MongoDB, so schemas, indexes and queries are written for it.
- **Real-time:** Socket.IO
- **Background jobs:** BullMQ + Redis (optional but preferred). Job code sits behind an interface so the app still runs for the demo if Redis is unavailable (fallback: in-process scheduler such as `node-cron`). Document which mode is active.
- **Validation:** Zod on every request body, query and param
- **Auth:** JWT access token + refresh token, passwords hashed with bcrypt
- **Config:** `.env` plus a typed config module; ship `.env.example`
- **Dev setup:** `MONGO_DB_ATLAS` and redis from `redis`
- **Time:** store all timestamps in UTC; clinic timezone stored per clinic (default `Asia/Kolkata`); API returns ISO 8601
- **Language:** JavaScript or TypeScript. The agent should choose one and apply it consistently (TypeScript preferred).

### Constraints
- Hackathon timeline: prefer simple, robust solutions over clever ones.
- Everything must be demo-able on a laptop with seed data.
- No secrets in the repo.
- Every business rule lives in a **service layer**, never in route handlers.

## 6. Core Backend Requirements

### 6.1 Authentication and Accounts
- Register and login for patients (name, phone or email, password; **ask only what is necessary**).
- Staff accounts (receptionist, doctor, clinic_admin) are created by `clinic_admin` or by a seed script.
- Refresh-token rotation, logout, `GET /me`.
- Optional profile fields for patients, all skippable: date of birth, gender (optional, self-described allowed), preferred language, UI theme preference, accessibility needs.
- Rate limiting on auth endpoints; secure headers (`helmet`); CORS configured by env.

### 6.2 Clinics, Doctors and Slots
- Clinic: name, address, timezone, opening hours, contact details, active flag.
- Doctor: belongs to a clinic; name, speciality, short bio, photo URL, default consultation duration, active flag.
- Availability: weekly schedule templates per doctor, plus date-specific overrides (leave, extra hours).
- **Slots are materialised** as documents (doctor + start time + end time + status) generated from templates for a rolling window (e.g. next 14 days), via a job and an on-demand endpoint. Materialised slots are what makes atomic reservation possible.
- Slot statuses: `available`, `held` (optional short hold), `booked`, `blocked`.
- List endpoints: clinics, doctors of a clinic, available slots of a doctor for a date range.

### 6.3 Booking, Cancelling and Rescheduling (the part judges will probe)

**Requirement:** two patients requesting the same doctor/time slot at nearly the same time → **exactly one succeeds**, the other gets a clear `409 SLOT_TAKEN`.

Use **defence in depth**, with at least two independent layers:

1. **Conditional atomic update on the slot:**
   `findOneAndUpdate({ _id: slotId, status: 'available' }, { $set: { status: 'booked', appointmentId } })`. If it returns null, the slot was taken, so respond with 409.
2. **Database uniqueness constraint** as the final guarantee, e.g. a unique **partial** index on `appointments` over `(slotId)` where `status` is an active status, so a second active appointment for the same slot is impossible even if application logic has a bug.
3. Optionally a unique index on `slots (doctorId, startTime)` to prevent duplicate slot generation.

Additional rules:
- **No duplicate bookings by the same patient:** a patient may not hold two active appointments with the same doctor on the same day, nor two overlapping appointments anywhere.
- **Idempotency:** the booking endpoint accepts an `Idempotency-Key` header; retries with the same key return the original result and never create a second booking.
- **Cancel:** allowed for the owner (or reception/admin) while status is `booked` or `checked_in`. Cancellation is idempotent, frees the slot atomically, removes the patient from the queue if checked in, and triggers a queue recompute and broadcast. A configurable cutoff window (e.g. no self-cancel within 30 minutes of start) is supported.
- **Reschedule:** must be atomic from the patient's point of view: reserve the **new** slot first, then release the **old** one. If the new slot is taken, the old booking is untouched. Use a MongoDB transaction (requires a replica set, hence docker-compose must run MongoDB as a single-node replica set). If transactions are not used, implement and document a compensating rollback. Keep reschedule history on the appointment.
- **Stale cleanup:** held or pending slots expire after a TTL; booked-but-never-checked-in appointments past a grace period become `no_show`, and their slot is closed (not re-opened for a past time).
- Appointment statuses: `booked`, `checked_in`, `in_consultation`, `completed`, `cancelled`, `no_show`. Document the **state machine** and allowed transitions in `RULES.md`; reject illegal transitions.
- Appointments carry a `visitCategory` (e.g. `general`, `pregnancy`, `child`, `follow_up`, `other`) and an optional short `reason`.

### 6.4 Check-in and Queue Management
- Check-in by the patient (button or QR code at the clinic) or by reception.
- One **queue per doctor per day**. Each entry has: tokenNumber, type (`scheduled` | `walk_in`), status (`waiting`, `called`, `in_consultation`, `done`, `skipped`, `cancelled`, `no_show`), checkedInAt, priority flag, appointmentId (null for walk-ins).
- **Token numbers** are sequential per doctor per day, generated atomically (`findOneAndUpdate` with `$inc` on a counter document). Never compute them with count-then-insert.
- **Walk-ins:** reception adds a walk-in (name, phone optional, doctor); a registered patient can be linked, an unregistered one is allowed.
- **Queue ordering must stay consistent when walk-ins and scheduled patients mix.** Define one deterministic rule and document it in `RULES.md`. Suggested default:
  1. `priority` (emergency) entries first, set by reception or doctor only.
  2. Then ordered by an **effective time**: for scheduled patients who check in on time or early, the slot start time; for late arrivals (beyond a grace window, e.g. 10 minutes), the check-in time; for walk-ins, the check-in time.
  3. Ties broken by token number.
- Reception can: check in, add walk-in, mark no-show, skip (move to later), reorder with a reason (audit-logged), cancel an entry.
- Position and wait are always **computed server-side** from the single ordering function, so every client sees the same answer.

### 6.5 Doctor Actions
- View own queue for today.
- **Call next:** atomically moves the top waiting entry to `called` (or `in_consultation`) so two simultaneous calls cannot call the same patient.
- **Mark complete:** closes the consultation, records the actual duration, advances the queue.
- Can set availability changes (e.g. "taking a break", "running 15 min late"), which updates estimates and notifies waiting patients.

### 6.6 Wait-Time Estimation
- Per doctor, keep a rolling average of actual consultation duration (e.g. last 10 completed consultations that day, falling back to the configured default duration).
- `estimatedWait = remaining time of current consultation + (patients ahead × average duration)`.
- Return as a range or friendly bucket as well as minutes (e.g. "about 15–20 min"), because a precise number that is wrong feels worse than an honest range.
- Recomputed on every queue change and broadcast to affected patients.

## 7. Real-Time Layer (Socket.IO)

- Authenticate the socket handshake with the JWT; reject unauthenticated connections.
- **Rooms:** `user:{userId}` (personal updates), `doctor:{doctorId}:queue` (doctor dashboard), `clinic:{clinicId}:reception` (reception dashboard). Users can only join rooms their role allows.
- **Events (server → client)**, finalised in `RULES.md`:
  - `queue:updated` — full ordered queue snapshot for staff rooms
  - `queue:position` — the patient's own position, token, estimated wait, status
  - `patient:called` — "it's your turn" for the patient
  - `appointment:updated` — booked/rescheduled/cancelled changes
  - `doctor:delay` — doctor running late, with new estimate
- Every queue event carries a monotonically increasing `version`. Clients ignore events older than what they hold. On reconnect the client fetches a REST snapshot, then applies events with a newer version.
- Patient rooms receive **only that patient's own data**. Staff rooms never leak data across clinics.
- The queue mutation and the broadcast are produced from one service function so they cannot drift apart.

## 8. Background Jobs (BullMQ / fallback scheduler)

- **Reminders:** e.g. 24 hours and 1 hour before the appointment (stored as notification records; delivery channel is pluggable: in-app now, SMS/email/WhatsApp later).
- **Stale booking cleanup:** release expired holds, mark `no_show`.
- **Slot generation:** roll the slot window forward daily.
- **Queue housekeeping:** close yesterday's queues, reset counters.
- Jobs are idempotent and safe to run twice. Failures are logged and retried with backoff.

## 9. Personalisation and USP Support (Backend)

The UI is shown to the **customer only** (never on a shared or public screen), so personalised theming is safe to apply. The backend supports it as follows:

- **Theme preference** on the user: `auto` (default), plus selectable themes such as `soft`, `calm`, `bright`, `maternity` (baby-friendly). Different gendered looks are offered as **choices and suggestions**, and the user can always change them. Never force a theme from gender alone.
- **Experience config endpoint** (e.g. `GET /experience?appointmentId=...`): returns `themeKey`, a warm greeting (uses first name and time of day), tone variant, and which tips to show. Theme resolution order: appointment `visitCategory` (e.g. `pregnancy` → `maternity`) → user preference → gender-based suggestion → default.
- **Tips and quotes content:** a `tips` collection (text, category/tags such as `pregnancy`, `child`, `general`, `waiting`, `after_visit`, language, active flag), seedable, with an endpoint returning a relevant tip or quote for the current context (e.g. while waiting, after the visit).
- **Notification copy** is warm and human, kept in a central template file so tone is consistent.
- **Privacy handling:** gender, visit category and reason are optional/minimal. They are shown to the patient and to the treating doctor and reception only where needed, never to other patients. Document what each role can see in `RULES.md`.

## 10. Additional Differentiators (more unique selling points)

Must-have for the demo is Sections 4 to 9. The following are ranked by value for effort; the agent should include the "MVP-lite" ones in `BUILD.md` and put the rest in a stretch list.

| Idea | Backend support needed | Tier |
|---|---|---|
| **Greet by name + time of day** ("Good morning, Aarav") | `experience` endpoint | MVP-lite |
| **"Leave now" alert**: tells the patient when to start walking to the clinic based on live ETA | notification job + ETA | MVP-lite |
| **Running-late one tap**: patient says "I'll be 10 min late" and gets a graceful position adjustment instead of losing their turn | endpoint + queue rule | MVP-lite |
| **Kind delay messages**: when a doctor runs late, patients get an apology with a fresh estimate | `doctor:delay` event | MVP-lite |
| **Calm waiting mode**: tips, breathing prompts, "what to expect", while waiting | `tips` collection | MVP-lite |
| **Post-visit thank-you and care tips** with one-tap feedback (emoji rating) | `feedback` collection, tip category `after_visit` | MVP-lite |
| **Pre-visit checklist** ("bring your ID, previous reports") by visit category | field on `tips` or small `checklists` content | Stretch |
| **Book for family** (child, parent) via dependent profiles | `dependents` on user, appointment `forPatient` | Stretch |
| **Hindi / Hinglish / English** content | language field on tips and templates | Stretch |
| **QR check-in** at the clinic door | signed per-clinic QR token + check-in endpoint | Stretch |
| **Accessibility needs** (wheelchair access, large text, hearing support) flagged on the appointment for staff to prepare | profile field | Stretch |
| **Anonymous token display** for a waiting-room screen (tokens only, no names) | public read-only endpoint | Stretch |
| **Admin analytics**: average wait, no-show rate, busiest hours | aggregation endpoints | Stretch |

## 11. Security, Validation and Reliability

- Validate every input; return a consistent error shape `{ error: { code, message, details? } }` with stable error codes (`SLOT_TAKEN`, `ILLEGAL_TRANSITION`, `UNAUTHORIZED`, etc.).
- Ownership checks: a patient can only read and modify their own appointments.
- Rate limiting, `helmet`, CORS allow-list, no stack traces in production responses.
- Structured logging with a request ID; log every queue mutation with actor, entry, before and after (audit trail).
- Health endpoint (`/health`) that checks DB and Redis.
- Graceful shutdown (close sockets, queues, DB).

## 12. Demo Scenario (must work end-to-end)

1. Two patient sessions attempt to reserve the **same slot** at nearly the same moment → exactly one booking succeeds, the other receives `409 SLOT_TAKEN`.
2. The successful patient checks in.
3. The doctor advances the queue from the doctor dashboard.
4. The patient's **live queue position and estimated wait update without a page refresh**.

**Required deliverables to support the demo:**
- A **seed script** creating one clinic, two or three doctors, slots, a receptionist, a doctor login and a few patients.
- A **concurrency test script** (Node) that fires N parallel booking requests for one slot and asserts exactly one success. This is also the proof shown to judges.
- A script or test showing queue order stays correct with a mix of scheduled and walk-in patients.

## 13. Recommended Backend Structure (agent may refine)

```
server/
  src/
    config/          # env, db, redis, constants
    models/          # Mongoose schemas + indexes
    routes/          # thin route definitions
    controllers/     # request/response only
    services/        # all business rules (booking, queue, estimation, experience)
    sockets/         # auth, rooms, event emitters
    jobs/            # queues, workers, schedulers
    middleware/      # auth, rbac, validate, rateLimit, error
    validators/      # zod schemas
    utils/           # errors, logger, time helpers
    seed/            # seed data
    app.js | server.js
  tests/             # unit, integration, concurrency
  scripts/           # concurrency-demo, queue-demo
  seed.js
  start.js
  .env.example
```

## 14. Frontend / UI Requirements (recorded now, built later)

The backend must expose what these need. **No UI code in this phase.**

**Principles:** Minimal, Intuitive, Mobile-first, User-centric, Consistent, Accessible (readable text, strong contrast, proper touch targets, keyboard navigation).

**Rules:**
1. One primary action per screen wherever practical.
2. Avoid putting everything inside cards.
3. Don't show every available feature simultaneously.
4. Use progressive disclosure for advanced functionality.
5. Prefer familiar navigation over creative but confusing navigation.
6. Keep forms short and ask only for necessary information.
7. Make mobile the primary consideration, not an afterthought.
8. Don't sacrifice usability for visual aesthetics.

**Warmth layer:** the experience must make people feel welcome and cared for. Because the UI is customer-facing only, we **may add UI elements for warmth** (illustrations, gentle animations, greetings, friendly empty states, tips and quotes) as long as they never get in the way of the primary action. Where possible:
- Adaptive themes (including different looks offered by gender preference, always user-changeable).
- Context themes, such as a baby-friendly look for pregnancy visits.
- Tips and quotes in waiting and post-visit moments.

## 15. Working Agreement for the Agent

1. Read this file fully. Do **not** write application code yet.
2. Create `BUILD.md`: the project split into ordered chunks, each with goal, files touched, dependencies, acceptance criteria, tests, and a checklist. It must also contain instructions the agent gives its future self (how to resume, what to re-read, definition of done).
3. Create `RULES.md`: the single source of truth for env vars, folder structure, naming and error conventions, **all DB schemas with indexes, all API endpoints** (method, path, auth/role, request, response, errors), state machines, queue ordering rule, socket events and rooms, job definitions, and per-role data visibility.
4. When something here is ambiguous, state the assumption in `RULES.md` rather than blocking. Ask a question only if it truly cannot proceed.
5. After every chunk, update `RULES.md` so it never drifts from the code.
6. Priority order when time is short: **booking atomicity → queue consistency → live updates → everything else.**
