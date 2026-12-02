import { randomUUID } from 'node:crypto';
import { io as clientIo } from 'socket.io-client';
import { demoHarness, login, post } from './demoHarness.js';

async function main() {
  const { base, seed, close } = await demoHarness();
  let socket: ReturnType<typeof clientIo> | undefined;
  try {
    const [first, second, doctor] = await Promise.all([
      login(base, seed.patients[0]!.email!, seed.password), login(base, seed.patients[1]!.email!, seed.password), login(base, 'asha@queuecare.demo', seed.password)
    ]);
    const slotId = seed.slots[0]!.id;
    const bookings = await Promise.all([first, second].map(token => post(base, '/appointments', token, { slotId }, randomUUID())));
    const winnerIndex = bookings.findIndex(result => result.status === 201);
    if (winnerIndex < 0 || bookings.filter(result => result.status === 201).length !== 1 || bookings.some((result, index) => index !== winnerIndex && (result.body.error as { code?: string })?.code !== 'SLOT_TAKEN')) throw new Error('Booking race failed');
    const winner = winnerIndex === 0 ? first : second;
    const appointmentId = (bookings[winnerIndex]!.body.appointment as { id: string }).id;
    socket = clientIo(base.replace('/api/v1', ''), { auth: { token: winner }, transports: ['websocket'] });
    await new Promise<void>((resolve, reject) => { socket!.once('connect', resolve); socket!.once('connect_error', reject); });
    const initialPosition = new Promise<{ queueVersion: number; position: number }>(resolve => socket!.once('queue:position', resolve));
    const checkin = await post(base, `/appointments/${appointmentId}/check-in`, winner, {});
    if (checkin.status !== 200) throw new Error(`Check-in failed: ${checkin.status}`);
    const before = await initialPosition;
    if (before.position !== 1) throw new Error('Initial position did not arrive');
    const queueResponse = await fetch(`${base}/doctors/${seed.doctors[0]!.id}/queue`, { headers: { Authorization: `Bearer ${doctor}` } });
    const snapshot = await queueResponse.json() as { queueVersion: number };
    const calledEvent = new Promise<{ queueVersion: number; tokenNumber: number }>(resolve => socket!.once('patient:called', resolve));
    const updatedPosition = new Promise<{ queueVersion: number; status: string }>(resolve => socket!.once('queue:position', resolve));
    const call = await post(base, `/doctors/${seed.doctors[0]!.id}/call-next`, doctor, { expectedVersion: snapshot.queueVersion });
    if (call.status !== 200) throw new Error(`Call-next failed: ${call.status}`);
    const [called, after] = await Promise.all([calledEvent, updatedPosition]);
    if (called.queueVersion <= before.queueVersion || after.status !== 'called') throw new Error('Live update did not advance');
    process.stdout.write('PASS: one booking winner, patient checked in, doctor called next, live queue update and patient-called event received.\n');
  } finally { socket?.disconnect(); await close(); }
}
main().catch(error => { process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`); process.exitCode = 1; });
