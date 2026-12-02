# QueueCare backend

QueueCare uses an existing MongoDB Atlas cluster or a locally installed MongoDB replica set.

1. Copy `.env.example` to `.env` and replace `JWT_ACCESS_SECRET` with a random secret of at least 32 bytes.
2. Set `MONGO_DB_ATLAS` to your existing Atlas replica-set URI, or a local replica set such as `mongodb://127.0.0.1:27017/queuecare?replicaSet=rs0&directConnection=true`.
3. Run `npm ci`, `npm run typecheck`, `npm run build`, then `npm run dev`. Set `TEST_MONGO_URI` to a separate test replica-set URI before `npm test`.
4. `GET http://localhost:4000/health` reports MongoDB, optional Redis and selected scheduler mode.

For a self-contained booking proof, run `npm run demo:concurrency` after setting the environment variables from `.env.example`. It creates and later deletes a separate temporary database, starts an ephemeral API listener, sends 20 parallel authenticated booking requests, and asserts one success and 19 `SLOT_TAKEN` conflicts. Set `DEMO_REQUESTS` to change the count (2–100).

Set `REDIS_URL` only if a Redis service is available; otherwise the later job layer uses its in-process fallback. Scheduler jobs themselves arrive in chunk 6. Set `TEST_MONGO_URI` to an isolated replica-set database URI when running integration tests.
