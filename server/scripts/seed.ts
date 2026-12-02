import 'dotenv/config';
import { parseEnv } from '../src/config/env.js';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { seedDemo } from '../src/seed/demo.js';

const config = parseEnv(process.env);
async function main() {
  if (!process.env.DEMO_SEED_PASSWORD) throw new Error('Set DEMO_SEED_PASSWORD before seeding.');
  await connectDatabase(config.MONGO_DB_ATLAS);
  try {
    const seed = await seedDemo(process.env.DEMO_SEED_PASSWORD);
    process.stdout.write(`Seed ready: clinic ${seed.clinic.id}, doctors ${seed.doctors.map(value => value.id).join(', ')}, demo slot ${seed.slots[0]!.id}. Accounts: admin@queuecare.demo, reception@queuecare.demo, asha@queuecare.demo, aarav@queuecare.demo, maya@queuecare.demo, riya@queuecare.demo.\n`);
  } finally { await disconnectDatabase(); }
}
main().catch(error => { process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`); process.exitCode = 1; });
