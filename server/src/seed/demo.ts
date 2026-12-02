import bcrypt from 'bcrypt';
import { Clinic } from '../models/Clinic.js';
import { Doctor } from '../models/Doctor.js';
import { Slot } from '../models/Slot.js';
import { Tip } from '../models/Tip.js';
import { User } from '../models/User.js';
import { AvailabilityTemplate } from '../models/AvailabilityTemplate.js';
import { clinicLocalDate } from '../utils/time.js';

export async function seedDemo(password: string) {
  if (password.length < 10) throw new Error('DEMO_SEED_PASSWORD must have at least 10 characters');
  const passwordHash = await bcrypt.hash(password, 12);
  const clinic = await Clinic.findOneAndUpdate({ name: 'QueueCare Demo Clinic' }, { $setOnInsert: { name: 'QueueCare Demo Clinic', address: 'Campus Health Centre', timezone: 'Asia/Kolkata', openingHours: Array.from({ length: 7 }, (_, dayOfWeek) => ({ dayOfWeek, startMinute: 540, endMinute: 1020 })), active: true } }, { upsert: true, returnDocument: 'after' });
  if (!clinic) throw new Error('Clinic seed failed');
  const users = [];
  for (const [role, name, email] of [
    ['clinic_admin', 'Clinic Admin', 'admin@queuecare.demo'], ['receptionist', 'Reception Desk', 'reception@queuecare.demo'],
    ['doctor', 'Dr Asha', 'asha@queuecare.demo'], ['doctor', 'Dr Vivek', 'vivek@queuecare.demo'], ['doctor', 'Dr Farah', 'farah@queuecare.demo'],
    ['patient', 'Aarav', 'aarav@queuecare.demo'], ['patient', 'Maya', 'maya@queuecare.demo'], ['patient', 'Riya', 'riya@queuecare.demo']
  ] as const) {
    const user = await User.findOneAndUpdate({ email }, { $set: { passwordHash, active: true }, $setOnInsert: { name, email, role, ...(role !== 'patient' ? { clinicId: clinic._id } : {}) } }, { upsert: true, returnDocument: 'after' });
    if (!user) throw new Error('User seed failed');
    users.push(user);
  }
  const doctors = [];
  for (const user of users.filter(user => user.role === 'doctor')) {
    const doctor = await Doctor.findOneAndUpdate({ userId: user._id }, { $setOnInsert: { userId: user._id, clinicId: clinic._id, name: user.name, speciality: 'General medicine', bio: 'Here to help you feel at ease.', defaultDurationMinutes: 15, active: true } }, { upsert: true, returnDocument: 'after' });
    if (!doctor) throw new Error('Doctor seed failed');
    user.doctorId = doctor._id; await user.save();
    doctors.push(doctor);
    if (!await AvailabilityTemplate.exists({ doctorId: doctor._id })) await AvailabilityTemplate.insertMany(Array.from({ length: 7 }, (_, dayOfWeek) => ({ doctorId: doctor._id, clinicId: clinic._id, dayOfWeek, startMinute: 540, endMinute: 1020, effectiveFromLocalDate: '2025-01-01', active: true })));
  }
  const startAt = new Date(Date.now() + 20 * 60_000);
  startAt.setUTCSeconds(0, 0);
  const slots = [];
  for (let i = 0; i < doctors.length; i++) {
    const doctor = doctors[i]!;
    const doctorStart = new Date(startAt.getTime() + i * 15 * 60_000);
    const slot = await Slot.findOneAndUpdate({ doctorId: doctor._id, startAt: doctorStart }, { $setOnInsert: { clinicId: clinic._id, doctorId: doctor._id, startAt: doctorStart, endAt: new Date(doctorStart.getTime() + 15 * 60_000), clinicLocalDate: clinicLocalDate(doctorStart, clinic.timezone), status: 'available', generationKey: 'demo' } }, { upsert: true, returnDocument: 'after' });
    if (!slot) throw new Error('Slot seed failed');
    slots.push(slot);
  }
  for (const [text, category] of [
    ['Take a slow breath. You are in the right place.', 'breathing'],
    ['Your doctor will invite you in when it is your turn.', 'waiting'],
    ['A few notes about your symptoms can help your visit.', 'what_to_expect'],
    ['Thank you for visiting. Take care of yourself today.', 'after_visit'],
    ['We are here to help, one step at a time.', 'general']
  ] as const) await Tip.updateOne({ text }, { $setOnInsert: { text, category, tags: [], language: 'en', active: true, sortWeight: 1 } }, { upsert: true });
  return { clinic, doctors, slots, admin: users[0]!, receptionist: users[1]!, patients: users.slice(5), password };
}
