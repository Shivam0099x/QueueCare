export type UserRole = 'patient' | 'receptionist' | 'doctor' | 'clinic_admin';
export type ThemePreference = 'auto' | 'soft' | 'calm' | 'bright' | 'maternity';
export type ResolvedThemeKey = 'soft' | 'calm' | 'bright' | 'maternity' | 'staff';
export type PreferredLanguage = 'en' | 'hi' | 'hinglish';

export interface UserProfile {
  id: string;
  name: string;
  role: UserRole;
  clinicId?: string;
  doctorId?: string;
  email?: string;
  phone?: string;
  themePreference?: ThemePreference;
  preferredLanguage?: PreferredLanguage;
  dateOfBirth?: string;
  gender?: string;
  accessibilityNeeds?: string[];
  travelMinutes?: number;
}

export interface AuthResponse {
  user: UserProfile;
  accessToken: string;
}

export interface OpeningHour {
  dayOfWeek: number; // 0 = Sunday .. 6 = Saturday
  startMinute: number;
  endMinute: number;
}

export interface Clinic {
  id: string;
  name: string;
  address: string;
  timezone: string;
  contactPhone?: string;
  openingHours: OpeningHour[];
}

export interface Doctor {
  id: string;
  name: string;
  speciality: string;
  bio?: string;
  photoUrl?: string;
  defaultDurationMinutes: number;
}

export interface Slot {
  id: string;
  startAt: string;
  endAt: string;
  status: 'available';
}

export type VisitCategory = 'general' | 'pregnancy' | 'child' | 'follow_up' | 'other';

export type AppointmentStatus =
  | 'booked'
  | 'checked_in'
  | 'in_consultation'
  | 'completed'
  | 'cancelled'
  | 'no_show';

export interface RescheduleHistoryItem {
  fromSlotId: string;
  toSlotId: string;
  at: string | null;
  actorId: string;
}

export interface Appointment {
  id: string;
  slotId: string;
  clinicId: string;
  doctorId: string;
  startAt: string;
  endAt: string;
  status: AppointmentStatus;
  visitCategory: VisitCategory;
  reason?: string;
  lateNoticeMinutes?: number;
  cancelledAt?: string | null;
  rescheduleHistory?: RescheduleHistoryItem[];
}

export type QueueEntryStatus =
  | 'waiting'
  | 'called'
  | 'in_consultation'
  | 'done'
  | 'skipped'
  | 'cancelled'
  | 'no_show';

export interface WaitEstimate {
  averageDurationMinutes: number;
  estimatedMinutes: number;
  rangeMinutes: { min: number; max: number };
  label: string;
  asOf: string;
  calculationVersion: number;
}

export interface PatientQueueSnapshot {
  queueVersion: number;
  doctorId: string;
  localDate: string;
  tokenNumber: number | null;
  status: QueueEntryStatus | AppointmentStatus;
  position: number | null;
  estimate: WaitEstimate | null;
}

export interface ExperienceConfig {
  themeKey: ResolvedThemeKey;
  themeSource: 'preference' | 'visit_category' | 'default';
  greeting: string;
  toneVariant: 'warm';
  tipCategories: string[];
  clinicLocalTime: string;
  suggestedThemeKey: ResolvedThemeKey | null;
}

export type TipContext = 'waiting' | 'after_visit' | 'general' | 'breathing' | 'what_to_expect';

export interface TipItem {
  id: string;
  text: string;
  category: string;
}

export type NotificationKind =
  | 'reminder_24h'
  | 'reminder_1h'
  | 'leave_now'
  | 'doctor_delay'
  | 'patient_called'
  | 'post_visit';

export interface NotificationItem {
  id: string;
  kind: NotificationKind;
  message: string;
  createdAt: string;
  readAt: string | null;
}

export interface ApiErrorEnvelope {
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
  requestId?: string;
}

export interface QueuePositionEvent {
  doctorId: string;
  localDate: string;
  queueVersion: number;
  asOf: string;
  appointmentId: string | null;
  queueEntryId: string;
  tokenNumber: number;
  status: QueueEntryStatus;
  position: number | null;
  estimate: WaitEstimate | null;
}

export interface PatientCalledEvent {
  doctorId: string;
  localDate: string;
  queueVersion: number;
  asOf: string;
  appointmentId: string | null;
  queueEntryId: string;
  tokenNumber: number;
  message: string;
}

export interface DoctorDelayPatientEvent {
  doctorId: string;
  localDate: string;
  queueVersion: number;
  message: string;
  estimate?: WaitEstimate;
}

export interface AppointmentUpdatedEvent {
  appointmentId: string;
  clinicId: string;
  doctorId: string;
  slotId: string;
  startAt: string;
  endAt: string;
  status: AppointmentStatus;
  visitCategory: VisitCategory;
}

export interface StaffQueueEntry {
  id: string;
  tokenNumber: number;
  type: 'scheduled' | 'walk_in';
  status: QueueEntryStatus;
  priority: boolean;
  position: number | null;
  estimate: WaitEstimate | null;
  patientId: string | null;
  appointmentId: string | null;
  displayName?: string;
  phone?: string | null;
}

export interface StaffDoctorQueueSnapshot {
  queueVersion: number;
  doctorId: string;
  localDate: string;
  orderPolicy: string;
  entries: StaffQueueEntry[];
  current: string | null;
  asOf: string;
}

export interface DoctorDelayStaffEvent {
  doctorId: string;
  localDate: string;
  queueVersion: number;
  delayMinutes: number;
  breakUntil: string | null;
}
