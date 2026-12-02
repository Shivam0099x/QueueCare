import { randomUUID } from 'node:crypto';
import { demoHarness, login, post } from './demoHarness.js';

async function main() {
  const { base, seed, close } = await demoHarness();
  try {
    const patient = await login(base, 'aarav@queuecare.demo', seed.password);
    const reception = await login(base, 'reception@queuecare.demo', seed.password);
    const doctor = await login(base, 'asha@queuecare.demo', seed.password);
    const booked = await post(base, '/appointments', patient, { slotId: seed.slots[0]!.id }, randomUUID());
    if (booked.status !== 201) throw new Error('Scheduled booking failed');
    const appointmentId = (booked.body.appointment as { id: string }).id;
    const checkin = await post(base, `/appointments/${appointmentId}/check-in`, patient, {});
    const walkIn = await post(base, `/clinics/${seed.clinic.id}/walk-ins`, reception, { doctorId: seed.doctors[0]!.id, name: 'Walk-in' });
    if (checkin.status !== 200 || walkIn.status !== 201) throw new Error('Queue setup failed');
    const first = await fetch(`${base}/doctors/${seed.doctors[0]!.id}/queue`, { headers: { Authorization: `Bearer ${doctor}` } });
    const snapshot = await first.json() as { entries: { id: string; position: number }[]; queueVersion: number };
    if (snapshot.entries[0]?.id !== (walkIn.body.queueEntry as { id: string }).id || snapshot.entries[1]?.id !== (checkin.body.queueEntry as { id: string }).id) throw new Error('Effective-time order is wrong');
    const priority = await post(base, `/queue-entries/${(checkin.body.queueEntry as { id: string }).id}/priority`, reception, { priority: true, reason: 'Urgent operational need' });
    if (priority.status !== 200) throw new Error('Priority update failed');
    const second = await fetch(`${base}/doctors/${seed.doctors[0]!.id}/queue`, { headers: { Authorization: `Bearer ${doctor}` } });
    const after = await second.json() as { entries: { id: string; position: number }[] };
    if (after.entries[0]?.id !== (checkin.body.queueEntry as { id: string }).id) throw new Error('Priority order is wrong');
    process.stdout.write('PASS: scheduled and walk-in effective-time order, then priority reorder, with server-computed positions.\n');
  } finally { await close(); }
}
main().catch(error => { process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`); process.exitCode = 1; });
