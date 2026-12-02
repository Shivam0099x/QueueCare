import { apiRequest } from './client';
import type {
  Appointment,
  AppointmentStatus,
  AuthResponse,
  Clinic,
  Doctor,
  ExperienceConfig,
  NotificationItem,
  PatientQueueSnapshot,
  Slot,
  StaffDoctorQueueSnapshot,
  TipContext,
  TipItem,
  UserProfile,
  VisitCategory,
} from '../types/api';

export const authApi = {
  register(payload: { name: string; email?: string; phone?: string; password: string }) {
    return apiRequest<AuthResponse>('/api/v1/auth/register', {
      method: 'POST',
      auth: false,
      retryOn401: false,
      body: payload,
    });
  },
  login(payload: { contact: string; password: string }) {
    return apiRequest<AuthResponse>('/api/v1/auth/login', {
      method: 'POST',
      auth: false,
      retryOn401: false,
      body: payload,
    });
  },
  logout() {
    return apiRequest<{ loggedOut: boolean }>('/api/v1/auth/logout', {
      method: 'POST',
      auth: true,
      retryOn401: false,
      body: {},
    });
  },
  me() {
    return apiRequest<{ user: UserProfile }>('/api/v1/me');
  },
  updateMe(patch: Partial<Pick<UserProfile, 'name' | 'email' | 'phone' | 'dateOfBirth' | 'gender' | 'preferredLanguage' | 'themePreference' | 'accessibilityNeeds' | 'travelMinutes'>>) {
    return apiRequest<{ user: UserProfile }>('/api/v1/me', {
      method: 'PATCH',
      body: patch,
    });
  },
};

export const discoveryApi = {
  listClinics(params?: { cursor?: string; limit?: number }) {
    const q = new URLSearchParams();
    if (params?.cursor) q.set('cursor', params.cursor);
    if (params?.limit) q.set('limit', String(params.limit));
    const qs = q.toString();
    return apiRequest<{ items: Clinic[]; nextCursor: string | null }>(`/api/v1/clinics${qs ? `?${qs}` : ''}`, {
      auth: false,
    });
  },
  listDoctors(clinicId: string, params?: { cursor?: string; limit?: number }) {
    const q = new URLSearchParams();
    if (params?.cursor) q.set('cursor', params.cursor);
    if (params?.limit) q.set('limit', String(params.limit));
    const qs = q.toString();
    return apiRequest<{ items: Doctor[]; nextCursor: string | null }>(
      `/api/v1/clinics/${clinicId}/doctors${qs ? `?${qs}` : ''}`,
      { auth: false }
    );
  },
  listSlots(doctorId: string, from: string, to: string) {
    const q = new URLSearchParams({ from, to });
    return apiRequest<{ items: Slot[] }>(`/api/v1/doctors/${doctorId}/slots?${q.toString()}`, {
      auth: false,
    });
  },
};

export const appointmentsApi = {
  list(params?: { status?: AppointmentStatus; from?: string; to?: string; cursor?: string; limit?: number }) {
    const q = new URLSearchParams();
    if (params?.status) q.set('status', params.status);
    if (params?.from) q.set('from', params.from);
    if (params?.to) q.set('to', params.to);
    if (params?.cursor) q.set('cursor', params.cursor);
    if (params?.limit) q.set('limit', String(params.limit));
    const qs = q.toString();
    return apiRequest<{ items: Appointment[]; nextCursor: string | null }>(`/api/v1/appointments${qs ? `?${qs}` : ''}`);
  },
  get(id: string) {
    return apiRequest<{ appointment: Appointment }>(`/api/v1/appointments/${id}`);
  },
  book(payload: { slotId: string; visitCategory?: VisitCategory; reason?: string }, idempotencyKey: string) {
    return apiRequest<{ appointment: Appointment }>('/api/v1/appointments', {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body: payload,
    });
  },
  cancel(id: string, reason?: string) {
    return apiRequest<{ appointment: { id: string; status: 'cancelled'; cancelledAt: string | null }; queueVersion?: number }>(
      `/api/v1/appointments/${id}/cancel`,
      {
        method: 'POST',
        body: reason?.trim() ? { reason: reason.trim() } : {},
      }
    );
  },
  reschedule(id: string, newSlotId: string, idempotencyKey: string) {
    return apiRequest<{ appointment: Appointment; queueVersion?: number }>(
      `/api/v1/appointments/${id}/reschedule`,
      {
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey },
        body: { newSlotId },
      }
    );
  },
  checkIn(id: string) {
    return apiRequest<{ queueEntry: { id: string; tokenNumber: number; status: 'waiting' }; queueVersion: number }>(
      `/api/v1/appointments/${id}/check-in`,
      {
        method: 'POST',
        body: {},
      }
    );
  },
  runningLate(id: string) {
    return apiRequest<{ appointmentId: string; lateNoticeMinutes: number; queued: boolean }>(
      `/api/v1/appointments/${id}/running-late`,
      {
        method: 'POST',
        body: { minutes: 10 },
      }
    );
  },
  submitFeedback(id: string, rating: number) {
    return apiRequest<{ feedback: { id: string; appointmentId: string; rating: number } }>(
      `/api/v1/appointments/${id}/feedback`,
      {
        method: 'POST',
        body: { rating },
      }
    );
  },
};

export const queueApi = {
  myQueue(appointmentId: string) {
    const q = new URLSearchParams({ appointmentId });
    return apiRequest<PatientQueueSnapshot>(`/api/v1/me/queue?${q.toString()}`);
  },
  doctorQueue(doctorId: string, date?: string) {
    const q = new URLSearchParams();
    if (date) q.set('date', date);
    const qs = q.toString();
    return apiRequest<StaffDoctorQueueSnapshot>(
      `/api/v1/doctors/${doctorId}/queue${qs ? `?${qs}` : ''}`
    );
  },
  receptionQueue(clinicId: string, params?: { date?: string; doctorId?: string }) {
    const q = new URLSearchParams();
    if (params?.date) q.set('date', params.date);
    if (params?.doctorId) q.set('doctorId', params.doctorId);
    const qs = q.toString();
    return apiRequest<{ items: StaffDoctorQueueSnapshot[] }>(
      `/api/v1/clinics/${clinicId}/reception/queue${qs ? `?${qs}` : ''}`
    );
  },
  addWalkIn(
    clinicId: string,
    payload: { doctorId: string; name: string; phone?: string; patientId?: string; priority?: boolean }
  ) {
    return apiRequest<{
      queueEntry: { id: string; tokenNumber: number; status: 'waiting'; type: 'walk_in' };
      queueVersion: number;
    }>(`/api/v1/clinics/${clinicId}/walk-ins`, {
      method: 'POST',
      body: payload,
    });
  },
  callNext(doctorId: string, expectedVersion: number) {
    return apiRequest<{
      queueEntry: { id: string; tokenNumber: number; status: 'called' };
      queueVersion: number;
    }>(`/api/v1/doctors/${doctorId}/call-next`, {
      method: 'POST',
      body: { expectedVersion },
    });
  },
  startConsultation(entryId: string) {
    return apiRequest<{
      queueEntry: { id: string; status: 'in_consultation'; startedAt: string };
      queueVersion: number;
    }>(`/api/v1/queue-entries/${entryId}/start`, {
      method: 'POST',
      body: {},
    });
  },
  completeConsultation(entryId: string) {
    return apiRequest<{
      queueEntry: { id: string; status: 'done'; actualDurationMinutes: number };
      queueVersion: number;
    }>(`/api/v1/queue-entries/${entryId}/complete`, {
      method: 'POST',
      body: {},
    });
  },
  setDoctorStatus(doctorId: string, payload: { delayMinutes?: number; breakUntil?: string | null }) {
    return apiRequest<{
      doctorId: string;
      delayMinutes: number;
      breakUntil: string | null;
      queueVersion: number;
    }>(`/api/v1/doctors/${doctorId}/status`, {
      method: 'PATCH',
      body: payload,
    });
  },
  setPriority(entryId: string, priority: boolean, reason: string) {
    return apiRequest<{ queueEntry: { id: string; priority: boolean }; queueVersion: number }>(
      `/api/v1/queue-entries/${entryId}/priority`,
      { method: 'POST', body: { priority, reason } }
    );
  },
  skipEntry(entryId: string, minutes: number, reason: string) {
    return apiRequest<{
      queueEntry: { id: string; status: 'skipped'; skipUntil?: string };
      queueVersion: number;
    }>(`/api/v1/queue-entries/${entryId}/skip`, {
      method: 'POST',
      body: { minutes, reason },
    });
  },
  reorderEntry(entryId: string, position: number, expectedVersion: number, reason: string) {
    return apiRequest<{ queueVersion: number; entries: Array<{ id: string; position: number }> }>(
      `/api/v1/queue-entries/${entryId}/reorder`,
      { method: 'POST', body: { position, expectedVersion, reason } }
    );
  },
  markNoShow(entryId: string, reason: string) {
    return apiRequest<{ queueEntry: { id: string; status: 'no_show' }; queueVersion: number }>(
      `/api/v1/queue-entries/${entryId}/no-show`,
      { method: 'POST', body: { reason } }
    );
  },
  cancelEntry(entryId: string, reason: string) {
    return apiRequest<{ queueEntry: { id: string; status: 'cancelled' }; queueVersion: number }>(
      `/api/v1/queue-entries/${entryId}/cancel`,
      { method: 'POST', body: { reason } }
    );
  },
};

export const experienceApi = {
  get(appointmentId?: string) {
    const q = new URLSearchParams();
    if (appointmentId) q.set('appointmentId', appointmentId);
    const qs = q.toString();
    return apiRequest<ExperienceConfig>(`/api/v1/experience${qs ? `?${qs}` : ''}`);
  },
  tips(context: TipContext, appointmentId?: string) {
    const q = new URLSearchParams({ context });
    if (appointmentId) q.set('appointmentId', appointmentId);
    return apiRequest<{ items: TipItem[]; nextCursor: string | null }>(`/api/v1/tips?${q.toString()}`);
  },
  notifications(params?: { cursor?: string; limit?: number }) {
    const q = new URLSearchParams();
    if (params?.cursor) q.set('cursor', params.cursor);
    if (params?.limit) q.set('limit', String(params.limit));
    const qs = q.toString();
    return apiRequest<{ items: NotificationItem[]; nextCursor: string | null }>(
      `/api/v1/notifications${qs ? `?${qs}` : ''}`
    );
  },
  markNotificationRead(id: string) {
    return apiRequest<{ notification: { id: string; readAt: string } }>(`/api/v1/notifications/${id}/read`, {
      method: 'POST',
      body: {},
    });
  },
};
