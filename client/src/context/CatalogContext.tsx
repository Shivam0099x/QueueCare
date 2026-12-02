import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { discoveryApi } from '../api/endpoints';
import type { Clinic, Doctor } from '../types/api';
import { useAuth } from './AuthContext';

interface CatalogContextValue {
  clinicsById: Record<string, Clinic>;
  doctorsById: Record<string, Doctor>;
  doctorsByClinic: Record<string, Doctor[]>;
  ensureClinics: () => Promise<Clinic[]>;
  ensureDoctors: (clinicId: string) => Promise<Doctor[]>;
  registerClinic: (clinic: Clinic) => void;
  registerDoctor: (clinicId: string, doctor: Doctor) => void;
}

const CatalogContext = createContext<CatalogContextValue | null>(null);

export function CatalogProvider({ children }: { children: ReactNode }) {
  const { authStatus } = useAuth();
  const [clinicsById, setClinicsById] = useState<Record<string, Clinic>>({});
  const [doctorsById, setDoctorsById] = useState<Record<string, Doctor>>({});
  const [doctorsByClinic, setDoctorsByClinic] = useState<Record<string, Doctor[]>>({});
  const clinicsLoadedRef = useRef(false);
  const loadedClinicDoctorsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (authStatus === 'unauthenticated') {
      clinicsLoadedRef.current = false;
      loadedClinicDoctorsRef.current.clear();
      setClinicsById({});
      setDoctorsById({});
      setDoctorsByClinic({});
    }
  }, [authStatus]);

  const ensureClinics = useCallback(async (): Promise<Clinic[]> => {
    if (clinicsLoadedRef.current && Object.keys(clinicsById).length > 0) {
      return Object.values(clinicsById);
    }
    const items: Clinic[] = [];
    let cursor: string | undefined;
    do {
      const page = await discoveryApi.listClinics({ limit: 50, cursor });
      items.push(...page.items);
      cursor = page.nextCursor ?? undefined;
    } while (cursor);

    clinicsLoadedRef.current = true;
    setClinicsById(prev => {
      const next = { ...prev };
      for (const c of items) next[c.id] = c;
      return next;
    });
    return items;
  }, [clinicsById]);

  const ensureDoctors = useCallback(async (clinicId: string): Promise<Doctor[]> => {
    if (loadedClinicDoctorsRef.current.has(clinicId) && doctorsByClinic[clinicId]) {
      return doctorsByClinic[clinicId];
    }
    const items: Doctor[] = [];
    let cursor: string | undefined;
    do {
      const page = await discoveryApi.listDoctors(clinicId, { limit: 50, cursor });
      items.push(...page.items);
      cursor = page.nextCursor ?? undefined;
    } while (cursor);

    loadedClinicDoctorsRef.current.add(clinicId);
    setDoctorsByClinic(prev => ({ ...prev, [clinicId]: items }));
    setDoctorsById(prev => {
      const next = { ...prev };
      for (const d of items) next[d.id] = d;
      return next;
    });
    return items;
  }, [doctorsByClinic]);

  const registerClinic = useCallback((clinic: Clinic) => {
    setClinicsById(prev => ({ ...prev, [clinic.id]: clinic }));
  }, []);

  const registerDoctor = useCallback((clinicId: string, doctor: Doctor) => {
    setDoctorsById(prev => ({ ...prev, [doctor.id]: doctor }));
    setDoctorsByClinic(prev => {
      const existing = prev[clinicId] ?? [];
      if (existing.some(d => d.id === doctor.id)) return prev;
      return { ...prev, [clinicId]: [...existing, doctor] };
    });
  }, []);

  return (
    <CatalogContext.Provider
      value={{
        clinicsById,
        doctorsById,
        doctorsByClinic,
        ensureClinics,
        ensureDoctors,
        registerClinic,
        registerDoctor,
      }}
    >
      {children}
    </CatalogContext.Provider>
  );
}

export function useCatalog() {
  const ctx = useContext(CatalogContext);
  if (!ctx) throw new Error('useCatalog must be used inside CatalogProvider');
  return ctx;
}
