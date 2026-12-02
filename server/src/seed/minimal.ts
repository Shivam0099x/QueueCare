import { randomUUID } from 'node:crypto';
import bcrypt from 'bcrypt';
import { Clinic } from '../models/Clinic.js';
import { Doctor } from '../models/Doctor.js';
import { Slot } from '../models/Slot.js';
import { User } from '../models/User.js';
import { clinicLocalDate } from '../utils/time.js';

export async function seedMinimal(patientCount = 2) {
  const suffix = randomUUID().slice(0, 8);
  const password = `Demo-${randomUUID()}!`;
  const passwordHash = await bcrypt.hash(password, 12);
  const clinic = await Clinic.create({ name: `QueueCare Demo ${suffix}`, address: 'Demo Street', timezone: 'Asia/Kolkata', openingHours: [] });
  const doctorUser = await User.create({ role: 'doctor', clinicId: clinic._id, name: 'Dr Demo', email: `doctor-${suffix}@example.test`, passwordHash });
  const doctor = await Doctor.create({ clinicId: clinic._id, userId: doctorUser._id, name: doctorUser.name, speciality: 'General', defaultDurationMinutes: 15 });
  doctorUser.doctorId = doctor._id;
  await doctorUser.save();
  const patients = [];
  for (let i = 0; i < patientCount; i++) {
    patients.push(await User.create({ role: 'patient', name: `Demo Patient ${i + 1}`, email: `patient-${suffix}-${i + 1}@example.test`, passwordHash }));
  }
  const startAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
  startAt.setUTCMinutes(0, 0, 0);
  const endAt = new Date(startAt.getTime() + 15 * 60 * 1000);
  const slot = await Slot.create({ clinicId: clinic._id, doctorId: doctor._id, startAt, endAt, clinicLocalDate: clinicLocalDate(startAt, clinic.timezone), status: 'available', generationKey: `minimal-${suffix}` });
  return { clinic, doctorUser, doctor, patients, slot, password };
}
