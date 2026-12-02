import { Schema, model } from 'mongoose';

export const userRoles = ['patient', 'receptionist', 'doctor', 'clinic_admin'] as const;
export const themePreferences = ['auto', 'soft', 'calm', 'bright', 'maternity'] as const;

const userSchema = new Schema({
  role: { type: String, enum: userRoles, required: true },
  clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic' },
  doctorId: { type: Schema.Types.ObjectId, ref: 'Doctor' },
  name: { type: String, required: true, trim: true },
  email: { type: String, lowercase: true, trim: true },
  phone: { type: String, trim: true },
  passwordHash: { type: String, required: true, select: false },
  active: { type: Boolean, required: true, default: true },
  tokenVersion: { type: Number, required: true, default: 0 },
  bookingLockVersion: { type: Number, required: true, default: 0 },
  dateOfBirth: Date,
  gender: String,
  preferredLanguage: { type: String, enum: ['en', 'hi', 'hinglish'], default: 'en' },
  themePreference: { type: String, enum: themePreferences, required: true, default: 'auto' },
  accessibilityNeeds: { type: [String], default: [] },
  travelMinutes: Number,
  lastLoginAt: Date
}, { timestamps: true, collection: 'users' });

userSchema.index({ email: 1 }, { unique: true, name: 'users_email_unique', partialFilterExpression: { email: { $type: 'string' } } });
userSchema.index({ phone: 1 }, { unique: true, name: 'users_phone_unique', partialFilterExpression: { phone: { $type: 'string' } } });
userSchema.index({ clinicId: 1, role: 1, active: 1 });
userSchema.index({ doctorId: 1 }, { unique: true, partialFilterExpression: { doctorId: { $type: 'objectId' } } });
userSchema.pre('validate', function () {
  if (!this.email && !this.phone) this.invalidate('email', 'Email or phone is required');
  if (this.role !== 'patient' && !this.clinicId) this.invalidate('clinicId', 'Staff must belong to a clinic');
});

export const User = model('User', userSchema);
