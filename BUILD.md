# Backend build plan

The product brief is [PROJECT.md](PROJECT.md). [RULES.md](RULES.md) is the implementation contract. This plan covers `server/` only. Chunks 0–1 are implemented; chunk 2 is next.

## Contents

1. [Build order and gates](#build-order-and-gates)
2. [Chunks](#chunks)
3. [Final demo acceptance](#final-demo-acceptance)
4. [Stretch backlog](#stretch-backlog)
5. [Instructions for a fresh session](#instructions-for-a-fresh-session)

## Build order and gates

Use TypeScript, Express, Mongoose, Socket.IO, Zod and JWT. MongoDB transactions require a replica set from Atlas or a local MongoDB installation. The first three product gates are **atomic booking**, **consistent queue**, then **live updates**. Only the small prerequisites needed to test each gate come before it. A chunk is complete only after its acceptance criteria and named tests pass; check the boxes and record the date/evidence in this file. Keep `RULES.md` synchronized with implementation after every chunk.

## Chunks

### 0. Runtime and database foundation

**Goal:** Start a secure, observable API against a transactional MongoDB replica set.

**Files:** `server/package.json`, `tsconfig.json`, `.env.example`, `src/config/{env,db}.ts`, `src/{app,start}.ts`, `src/middleware/{validate,error,requestId}.ts`, `src/utils/{errors,logger,time}.ts`, `src/routes/health.ts`, `tests/helpers/*`.

**Depends on:** none.

**Acceptance:** Typed env rejects missing required values; `/health` reports MongoDB and scheduler mode; CORS, Helmet, structured request IDs, graceful shutdown work; a MongoDB replica set is connected and a smoke transaction commits.

**Tests:** env validation, error envelope, health degraded/healthy, smoke transaction.

- [x] Create TypeScript workspace and scripts.
- [x] Add typed config, replica-set connection and transaction helper.
- [x] Add validation/error/logging middleware and health route.
- [x] Run tests and record evidence.

**Completed 2026-12-02:** `npm run typecheck`, `npm run build`, and `npm test` passed (3 files, 7 tests). The transaction test committed and rolled back against a temporary local MongoDB 9 single-node `rs0` replica set. The built API returned `200 {status:"ok",mongo:"up",schedulerMode:"in_process",redis:"unused"}`. Local setup now uses Atlas or an installed MongoDB replica set.

### 1. Atomic booking vertical slice — highest product priority

**Goal:** Prove one winner for one slot before building broad CRUD.

**Files:** `src/models/{User,Clinic,Doctor,Slot,Appointment,IdempotencyRecord,RefreshToken}.ts`, `src/services/{auth,booking,appointmentState}.ts`, `src/routes/{auth,appointments}.ts`, `src/controllers/{auth,appointments}.ts`, `src/middleware/{auth,rbac,rateLimit}.ts`, `src/validators/{auth,appointment}.ts`, `src/seed/minimal.ts`, `tests/integration/booking.test.ts`, `scripts/concurrency-demo.ts`.

**Depends on:** 0. Use minimal seed identities and a materialized slot; full profile/availability management arrives later.

**Acceptance:** Two concurrent distinct patients target one slot: one `201`, one `409 SLOT_TAKEN`; N parallel requests yield exactly one `201`. Slot and appointment agree after every commit. Same key and body replay the original booking, while key reuse with changed body is rejected. Same patient cannot have overlapping active visits or two active visits with one doctor on the clinic's local day. Invalid status transitions fail. Refresh rotation works for login needed by the script.

**Tests:** parallel booking integration test against replica set; unique-index collision test; idempotency replay/conflict; overlap and same-doctor/day races; rollback on injected failure; `scripts/concurrency-demo.ts` sends N independent authenticated requests to a fresh slot, asserts exactly one success and N−1 `409 SLOT_TAKEN`, then reads DB state.

- [x] Create schemas and all booking indexes before accepting traffic.
- [x] Implement transactional conditional reservation and patient serialization.
- [x] Implement minimum auth and booking HTTP contract.
- [x] Run concurrency script with N=20 and tests; record result.

**Completed 2026-12-02:** `npm run typecheck`, `npm run build`, and `npm test` passed (4 files, 16 tests) against a temporary local MongoDB 9 `rs0` replica set. `npm run demo:concurrency` sent 20 parallel authenticated requests: one `201`, nineteen `409 SLOT_TAKEN`, and exactly one matching active appointment/slot. Tests covered unique indexes, same-patient races, overlap and same-doctor/day constraints, idempotency replay, rollback, refresh rotation, role/ownership checks and legal state transitions. The minimal seed and demo script use an existing replica set; no container runtime is part of setup.

### 2. Cancellation and rescheduling integrity

**Goal:** Preserve slot and appointment invariants through changes.

**Files:** `src/services/booking.ts`, `src/controllers/appointments.ts`, `src/routes/appointments.ts`, `src/validators/appointment.ts`, `src/models/{Appointment,Slot,QueueEntry,QueueDay}.ts`, `tests/integration/appointmentChanges.test.ts`.

**Depends on:** 1; queue removal can be wired in chunk 3, but the transaction interface must be defined now.

**Acceptance:** Cancel is idempotent, honors the patient cutoff and staff override, releases a future slot, and closes a past slot. Reschedule books the new slot and releases the old in one transaction; a taken target leaves the original unchanged. History is appended. Checked-in appointments cannot be rescheduled. Queue removal and version bump are part of the same transaction once chunk 3 lands.

**Tests:** taken target rollback, concurrent cancel/reschedule, replayed cancel, cutoff, past-slot closure, injected transaction failure.

- [ ] Add cancellation and reschedule service transactions.
- [ ] Add request/response validation.
- [ ] Add state and rollback tests.
- [ ] Recheck indexes and update `RULES.md` if needed.

### 3. Queue consistency — second product priority

**Goal:** Make one deterministic server-owned queue per doctor and clinic-local day.

**Files:** `src/models/{QueueDay,QueueEntry,QueueAudit,Notification,OutboxEvent}.ts`, `src/services/{queue,estimation}.ts`, `src/routes/{checkIns,queue,walkIns}.ts`, `src/controllers/{checkIns,queue,walkIns}.ts`, `src/validators/queue.ts`, `tests/{unit/queueOrder,integration/queue}.test.ts`, `scripts/queue-demo.ts`.

**Depends on:** 1–2.

**Acceptance:** Token counter uses atomic `$inc`; check-in and walk-in creation are retry-safe; priority, on-time, late, walk-in, skip and manual reorder follow `RULES.md`. One transaction serializes each doctor/day mutation, updates appointment/entry, increments version and writes audit/outbox. Simultaneous `call-next` cannot call the same entry. Patient snapshots expose only that patient's position and wait. Cancellation removes a waiting entry in the same transaction.

**Tests:** comparator table including tie tokens and announced lateness; mixed scheduled/walk-in `scripts/queue-demo.ts`; parallel check-in unique tokens; parallel call-next; reorder audit; queue version increments once per mutation; cancellation consistency.

- [ ] Implement QueueDay lock/counter/version and schemas.
- [ ] Implement ordering and estimate pure functions.
- [ ] Implement check-in, walk-in, skip, reorder, no-show, cancel, call and complete.
- [ ] Run mixed-queue and race tests; record evidence.

### 4. Live updates — third product priority

**Goal:** Deliver committed queue changes in order and recover after reconnect.

**Files:** `src/sockets/{auth,rooms,emitter}.ts`, `src/services/outbox.ts`, `src/jobs/outboxDispatcher.ts`, `src/routes/queue.ts`, `tests/integration/sockets.test.ts`.

**Depends on:** 3.

**Acceptance:** Handshake JWT and role/clinic checks gate rooms; every queue event has persisted `queueVersion`; outbox dispatches only committed mutations, retries safely, and emits staff and patient projections separately. A reconnecting client can GET a snapshot then ignore events with version ≤ snapshot version. No cross-clinic or other-patient leakage.

**Tests:** unauthorized/forbidden socket joins, room payload isolation, ordered versions after two mutations, disconnect/reconnect snapshot, dispatcher retry after simulated emit failure.

- [ ] Add authenticated socket connection and server-side room assignment.
- [ ] Dispatch transactional outbox events.
- [ ] Verify versions, reconnect and privacy.

### 5. Full accounts, clinic/doctor management and slot generation

**Goal:** Replace minimal seed-only setup with maintainable admin and discovery APIs.

**Files:** `src/models/{User,RefreshToken,Clinic,Doctor,AvailabilityTemplate,AvailabilityOverride,Slot}.ts`, `src/services/{auth,clinic,doctor,availability,slot}.ts`, matching `routes/`, `controllers/`, `validators/`, `src/jobs/slotGeneration.ts`, `tests/integration/{auth,discovery,slots}.test.ts`.

**Depends on:** 0–4.

**Acceptance:** Registration asks for name, one contact, password; staff provisioned only by clinic admin/seed; refresh rotates and logout revokes; public discovery omits private data; 14-day slots are generated idempotently in clinic timezone including DST boundaries, overrides and breaks; admin/doctor permissions obey `RULES.md`.

**Tests:** registration/contact uniqueness, token reuse, role/tenant isolation, DST/date override, duplicate generation, schedule change handling for booked slots.

- [ ] Complete auth and profile APIs.
- [ ] Add clinic, staff, doctor and availability management.
- [ ] Add on-demand and daily slot generation.
- [ ] Verify permissions and indexes.

### 6. Jobs, reminders and operations

**Goal:** Keep time-based state correct with or without Redis.

**Files:** `src/jobs/{interface,bullmq,inProcess,reminders,cleanup,slotGeneration,queueHousekeeping,outboxDispatcher}.ts`, `src/models/{Notification,JobLease}.ts`, `src/config/redis.ts`, `src/services/notification.ts`, `tests/integration/jobs.test.ts`.

**Depends on:** 1–5.

**Acceptance:** Health names `bullmq` or `in_process`; the same idempotent job handlers run in both modes. Jobs use DB claims/leases, retries and logs. Expired holds release, no-shows close, reminders persist once, daily slots roll forward, old queues close without deleting audit. Restart catches up missed work.

**Tests:** duplicate invocation, Redis absent, process restart catch-up, claim race, no-show boundary, reminder dedupe.

- [ ] Implement scheduler interface and both drivers.
- [ ] Add idempotent handlers, leases and retry policy.
- [ ] Test fallback and catch-up.

### 7. Personalisation and MVP-lite differentiators

**Goal:** Support the warm customer experience from PROJECT.md §9–10.

**Files:** `src/models/{Tip,Feedback,Notification}.ts`, `src/services/{experience,tip,feedback,notification}.ts`, `src/templates/notifications.ts`, matching `routes/`, `controllers/`, `validators/`, `src/jobs/leaveNow.ts`, `tests/integration/experience.test.ts`.

**Depends on:** 3–6.

**Acceptance:** Greeting uses first name and clinic-local time of day; experience endpoint resolves theme predictably; a patient can announce running 10 minutes late before check-in and the later queue insertion uses that notice; leave-now notification uses configured travel minutes and the best available live ETA; doctor delays send a kind message and fresh estimate; waiting tips/breathing/what-to-expect and post-visit thank-you/tip are available; one emoji feedback per completed appointment. No optional sensitive field is required for a warm experience.

**Tests:** theme precedence and manual override, timezone greeting, late adjustment boundary, leave-now one-shot/dedupe, delay update, tip filtering, feedback ownership.

- [ ] Add greeting and experience config.
- [ ] Add leave-now, running-late and kind-delay flows.
- [ ] Add calm waiting tips and post-visit feedback.
- [ ] Check patient-only visibility and tone templates.

### 8. Seed, demo and final verification

**Goal:** Make the judge's full path reproducible on one laptop.

**Files:** `src/seed/{seed,fixtures}.ts`, `scripts/{concurrency-demo,queue-demo,demo-smoke}.ts`, `tests/integration/demo.test.ts`, `server/README.md`, `server/.env.example`.

**Depends on:** all shipped chunks.

**Acceptance:** One documented command starts the API against the configured MongoDB replica set, one seeds a clinic, 2–3 doctors, a receptionist, doctor login, patients, tips and slots. Demo scripts are repeatable against an isolated dataset. All paths in [Final demo acceptance](#final-demo-acceptance) pass. Docs state Redis mode and demo credentials without real secrets.

**Tests:** clean-database seed twice, full demo smoke, `concurrency-demo` N=20, mixed queue script, RBAC and leak smoke.

- [ ] Seed realistic deterministic records.
- [ ] Document startup and demo commands.
- [ ] Run final scripts from a clean database.
- [ ] Mark all acceptance evidence and reconcile `RULES.md`.

## Final demo acceptance

PROJECT.md §12 is the release gate. In two patient sessions, send near-simultaneous bookings for the same slot: exactly one succeeds and the other receives `409 SLOT_TAKEN`. Check in the winner; have the doctor call and advance the queue; verify that the patient's position and estimate change over Socket.IO without refreshing. Run `scripts/concurrency-demo.ts` against one fresh slot with N parallel **distinct patient** booking requests and assert one success and N−1 conflicts; also assert exactly one active appointment and the slot's `appointmentId` matches it. Run `scripts/queue-demo.ts` for scheduled, late and walk-in patients and assert the published order and estimates.

## Stretch backlog

Separate from MVP-lite: visit-category pre-visit checklists; family/dependent bookings; Hindi/Hinglish/English content; signed clinic QR check-in; staff-facing accessibility needs; anonymous token-only waiting-room endpoint; admin analytics for wait/no-shows/busy hours. Each needs a later rule change, privacy review and tests before implementation.

## Instructions for a fresh session

1. Read `PROJECT.md` fully, then `RULES.md`, then this file. Read the current `server/` tree and test status; do not assume checked boxes imply code exists.
2. Start with the earliest incomplete chunk. Check dependencies and the product priority gates before broader features. Preserve the single service-layer business logic boundary.
3. For each finished subtask, tick its box. When the whole chunk passes, add a dated line below that chunk with commands and result. Update `RULES.md` immediately for every contract change, including schema/index migrations and payloads.
4. Use TypeScript strict mode, `camelCase` values, `PascalCase` types/models, UTC timestamps and ISO 8601 API dates. Keep routes thin, validate body/query/params with Zod, and keep tenant/ownership checks in services. Never log passwords, tokens, reason text or optional sensitive profile data.
5. Definition of done per chunk: listed acceptance criteria observed, meaningful named tests pass against a replica set, authorization and privacy tested for new endpoints/events, migrations/indexes verified, `.env.example` and docs updated, no secrets committed, and all checklist boxes ticked with evidence. Stop after sufficient verification.
6. If the new session is still the planning-only phase, wait for explicit user approval before creating application code.
