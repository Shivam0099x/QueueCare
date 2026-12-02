import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { io, type Socket } from 'socket.io-client';
import { getAccessToken, refreshAccessToken } from '../api/client';
import { experienceApi } from '../api/endpoints';
import type {
  AppointmentUpdatedEvent,
  DoctorDelayPatientEvent,
  DoctorDelayStaffEvent,
  PatientCalledEvent,
  QueuePositionEvent,
  StaffDoctorQueueSnapshot,
} from '../types/api';
import { useAuth } from './AuthContext';

export type ConnectionState = 'connected' | 'reconnecting' | 'offline';

interface SocketContextValue {
  connectionState: ConnectionState;
  latestQueuePositions: Record<string, QueuePositionEvent>; // keyed by appointmentId or queueEntryId
  latestDoctorDelays: Record<string, DoctorDelayPatientEvent>; // keyed by `${doctorId}:${localDate}`
  staffQueueSnapshots: Record<string, StaffDoctorQueueSnapshot>; // keyed by `${doctorId}:${localDate}`
  staffDoctorDelays: Record<string, DoctorDelayStaffEvent>; // keyed by `${doctorId}:${localDate}`
  calledAlert: PatientCalledEvent | null;
  dismissCalledAlert: () => void;
  lastAppointmentUpdate: AppointmentUpdatedEvent | null;
  reconnectTick: number;
  unreadAlertsCount: number;
  refreshUnreadAlerts: () => Promise<void>;
  seedHeldVersion: (doctorId: string, localDate: string, queueVersion: number) => void;
}

const SocketContext = createContext<SocketContextValue | null>(null);

const SOCKET_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? '';

export function SocketProvider({ children }: { children: ReactNode }) {
  const { user, accessToken } = useAuth();
  const [connectionState, setConnectionState] = useState<ConnectionState>(
    navigator.onLine ? 'connected' : 'offline'
  );
  const [latestQueuePositions, setLatestQueuePositions] = useState<Record<string, QueuePositionEvent>>({});
  const [latestDoctorDelays, setLatestDoctorDelays] = useState<Record<string, DoctorDelayPatientEvent>>({});
  const [staffQueueSnapshots, setStaffQueueSnapshots] = useState<Record<string, StaffDoctorQueueSnapshot>>({});
  const [staffDoctorDelays, setStaffDoctorDelays] = useState<Record<string, DoctorDelayStaffEvent>>({});
  const [calledAlert, setCalledAlert] = useState<PatientCalledEvent | null>(null);
  const [lastAppointmentUpdate, setLastAppointmentUpdate] = useState<AppointmentUpdatedEvent | null>(null);
  const [reconnectTick, setReconnectTick] = useState(0);
  const [unreadAlertsCount, setUnreadAlertsCount] = useState(0);

  const refreshUnreadAlerts = useCallback(async () => {
    if (!user || user.role !== 'patient' || !accessToken) {
      setUnreadAlertsCount(0);
      return;
    }
    try {
      const res = await experienceApi.notifications({ limit: 20 });
      setUnreadAlertsCount(res.items.filter(n => !n.readAt).length);
    } catch {
      // ignore background badge failure
    }
  }, [accessToken, user]);

  useEffect(() => {
    void refreshUnreadAlerts();
  }, [refreshUnreadAlerts, reconnectTick]);

  const socketRef = useRef<Socket | null>(null);
  // Strict monotonic version tracking per `${doctorId}:${localDate}` and event type
  const heldVersionsRef = useRef<Record<string, number>>({});
  const appliedEventTypesRef = useRef<Record<string, Set<string>>>({});

  const acceptEvent = useCallback((doctorId: string, localDate: string, queueVersion: number, eventType: string) => {
    const key = `${doctorId}:${localDate}`;
    const held = heldVersionsRef.current[key] ?? -1;
    if (queueVersion < held) return false;
    if (queueVersion > held) {
      heldVersionsRef.current[key] = queueVersion;
      appliedEventTypesRef.current[key] = new Set([eventType]);
      return true;
    }
    const seen = appliedEventTypesRef.current[key] ?? new Set<string>();
    if (seen.has(eventType)) return false;
    seen.add(eventType);
    appliedEventTypesRef.current[key] = seen;
    return true;
  }, []);

  const seedHeldVersion = useCallback((doctorId: string, localDate: string, queueVersion: number) => {
    const key = `${doctorId}:${localDate}`;
    const held = heldVersionsRef.current[key] ?? -1;
    if (queueVersion > held) {
      heldVersionsRef.current[key] = queueVersion;
      appliedEventTypesRef.current[key] = new Set(['snapshot']);
    }
  }, []);

  useEffect(() => {
    const handleOnline = () => {
      setConnectionState(socketRef.current?.connected ? 'connected' : 'reconnecting');
      setReconnectTick(t => t + 1);
    };
    const handleOffline = () => setConnectionState('offline');
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        setReconnectTick(t => t + 1);
      }
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  useEffect(() => {
    if (!user || !accessToken) {
      socketRef.current?.disconnect();
      socketRef.current = null;
      setLatestQueuePositions({});
      setLatestDoctorDelays({});
      setStaffQueueSnapshots({});
      setStaffDoctorDelays({});
      setCalledAlert(null);
      setLastAppointmentUpdate(null);
      heldVersionsRef.current = {};
      appliedEventTypesRef.current = {};
      return;
    }

    const socket = io(SOCKET_BASE || '/', {
      auth: cb => {
        cb({ token: getAccessToken() ?? accessToken });
      },
      transports: ['websocket', 'polling'],
      withCredentials: true,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnectionState(navigator.onLine ? 'connected' : 'offline');
      setReconnectTick(t => t + 1);
    });

    socket.on('disconnect', () => {
      setConnectionState(navigator.onLine ? 'reconnecting' : 'offline');
    });

    socket.on('connect_error', async err => {
      setConnectionState(navigator.onLine ? 'reconnecting' : 'offline');
      if (err?.message === 'UNAUTHORIZED') {
        await refreshAccessToken();
      }
    });

    socket.on('queue:position', (payload: QueuePositionEvent) => {
      if (!acceptEvent(payload.doctorId, payload.localDate, payload.queueVersion, 'queue:position')) return;
      const mapKey = payload.appointmentId ?? payload.queueEntryId;
      setLatestQueuePositions(prev => ({ ...prev, [mapKey]: payload }));
    });

    socket.on('patient:called', (payload: PatientCalledEvent) => {
      if (!acceptEvent(payload.doctorId, payload.localDate, payload.queueVersion, 'patient:called')) return;
      setCalledAlert(payload);
      const mapKey = payload.appointmentId ?? payload.queueEntryId;
      setLatestQueuePositions(prev => {
        const existing = prev[mapKey];
        if (!existing) return prev;
        return {
          ...prev,
          [mapKey]: {
            ...existing,
            queueVersion: payload.queueVersion,
            status: 'called',
            position: null,
            asOf: payload.asOf,
          },
        };
      });
    });

    socket.on('doctor:delay', (payload: DoctorDelayPatientEvent | DoctorDelayStaffEvent) => {
      if (!acceptEvent(payload.doctorId, payload.localDate, payload.queueVersion, 'doctor:delay')) return;
      const key = `${payload.doctorId}:${payload.localDate}`;
      if ('delayMinutes' in payload) {
        setStaffDoctorDelays(prev => ({ ...prev, [key]: payload }));
      } else {
        setLatestDoctorDelays(prev => ({ ...prev, [key]: payload }));
      }
    });

    socket.on('queue:updated', (payload: StaffDoctorQueueSnapshot) => {
      if (!acceptEvent(payload.doctorId, payload.localDate, payload.queueVersion, 'queue:updated')) return;
      const key = `${payload.doctorId}:${payload.localDate}`;
      setStaffQueueSnapshots(prev => ({ ...prev, [key]: payload }));
    });

    socket.on('appointment:updated', (payload: AppointmentUpdatedEvent) => {
      setLastAppointmentUpdate(payload);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [accessToken, acceptEvent, user]);

  return (
    <SocketContext.Provider
      value={{
        connectionState,
        latestQueuePositions,
        latestDoctorDelays,
        staffQueueSnapshots,
        staffDoctorDelays,
        calledAlert,
        dismissCalledAlert: () => setCalledAlert(null),
        lastAppointmentUpdate,
        reconnectTick,
        unreadAlertsCount,
        refreshUnreadAlerts,
        seedHeldVersion,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error('useSocket must be used inside SocketProvider');
  return ctx;
}
