# QueueCare backend

QueueCare uses an existing MongoDB Atlas cluster or a locally installed MongoDB replica set.

1. Copy `.env.example` to `.env`, provide your own MongoDB URI, and replace `JWT_ACCESS_SECRET` with a random secret of at least 32 bytes. Keep `.env` private.
2. Set `MONGO_DB_ATLAS` to your existing Atlas replica-set URI, or a local replica set such as `mongodb://127.0.0.1:27017/queuecare?replicaSet=rs0&directConnection=true`.
3. Run `npm ci`, `npm run typecheck`, `npm run build`, then `npm run dev`. Set `TEST_MONGO_URI` to a separate test replica-set URI before `npm test`.
4. `GET http://localhost:4000/health` reports MongoDB, optional Redis and selected scheduler mode.

Run `npm run seed` with `DEMO_SEED_PASSWORD` set to create one clinic, three doctors, a receptionist, admin, patients, availability templates, tips and near-term slots. Rerunning the seed updates the same users and doctors. The demo accounts are printed by the seed script; they all use the password you supplied.

`npm run demo:concurrency`, `npm run demo:queue`, and `npm run demo:smoke` create and later delete separate temporary databases. The concurrency script sends 20 parallel authenticated booking requests and asserts one success and 19 `SLOT_TAKEN` conflicts (`DEMO_REQUESTS` can be 2–100). The queue script checks scheduled/walk-in and priority order. The smoke script checks the complete live Socket.IO scenario.

Set `REDIS_URL` only if a Redis service is available; otherwise the durable job runner uses its in-process fallback. Set `TEST_MONGO_URI` to an isolated replica-set database URI when running integration tests. The API uses UTC timestamps and each clinic's timezone for local dates.
