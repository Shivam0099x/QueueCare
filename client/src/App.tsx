import { type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CatalogProvider } from './context/CatalogContext';
import { SocketProvider } from './context/SocketContext';
import { AlertsPage } from './pages/AlertsPage';
import { AppointmentDetailPage } from './pages/AppointmentDetailPage';
import { CheckInPage } from './pages/CheckInPage';
import { ChooseClinicPage } from './pages/ChooseClinicPage';
import { ChooseDoctorPage } from './pages/ChooseDoctorPage';
import { ChooseSlotPage } from './pages/ChooseSlotPage';
import { ConfirmBookingPage } from './pages/ConfirmBookingPage';
import { DoctorDashboardPage } from './pages/DoctorDashboardPage';
import { FeedbackPage } from './pages/FeedbackPage';
import { HomePage } from './pages/HomePage';
import { LiveQueuePage } from './pages/LiveQueuePage';
import { LoginPage } from './pages/LoginPage';
import { ProfilePage } from './pages/ProfilePage';
import { ReceptionDashboardPage } from './pages/ReceptionDashboardPage';
import { RegisterPage } from './pages/RegisterPage';
import { ReschedulePage } from './pages/ReschedulePage';
import { StaffStatusPage } from './pages/StaffStatusPage';
import { TipsPage } from './pages/TipsPage';

function LoadingSplash() {
  return (
    <div className="min-h-dvh bg-bg flex flex-col items-center justify-center gap-3 text-text-muted">
      <div className="w-10 h-10 rounded-full border-3 border-accent-bg border-t-primary animate-spin" />
      <p className="text-[14px] font-medium">Loading QueueCare...</p>
    </div>
  );
}

function RequirePatient({ children }: { children: ReactNode }) {
  const { user, initializing } = useAuth();
  if (initializing) return <LoadingSplash />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'patient') return <Navigate to="/staff-status" replace />;
  return <>{children}</>;
}

function RequireReception({ children }: { children: ReactNode }) {
  const { user, initializing } = useAuth();
  if (initializing) return <LoadingSplash />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'patient') return <Navigate to="/home" replace />;
  if (user.role !== 'receptionist' && user.role !== 'clinic_admin') {
    return <Navigate to="/staff-status" replace />;
  }
  return <>{children}</>;
}

function RequireDoctor({ children }: { children: ReactNode }) {
  const { user, initializing } = useAuth();
  if (initializing) return <LoadingSplash />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'patient') return <Navigate to="/home" replace />;
  if (user.role !== 'doctor') return <Navigate to="/staff-status" replace />;
  return <>{children}</>;
}

function RequireStaff({ children }: { children: ReactNode }) {
  const { user, initializing } = useAuth();
  if (initializing) return <LoadingSplash />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'patient') return <Navigate to="/home" replace />;
  if (user.role === 'receptionist') return <Navigate to="/reception" replace />;
  if (user.role === 'doctor') return <Navigate to="/doctor" replace />;
  return <>{children}</>;
}

function PublicOnly({ children }: { children: ReactNode }) {
  const { user, initializing } = useAuth();
  if (initializing) return <LoadingSplash />;
  if (user) {
    const dest =
      user.role === 'patient'
        ? '/home'
        : user.role === 'receptionist'
          ? '/reception'
          : user.role === 'doctor'
            ? '/doctor'
            : '/staff-status';
    return <Navigate to={dest} replace />;
  }
  return <>{children}</>;
}

export function App() {
  return (
    <AuthProvider>
      <CatalogProvider>
        <SocketProvider>
          <BrowserRouter>
            <Routes>
              <Route
                path="/login"
                element={
                  <PublicOnly>
                    <LoginPage />
                  </PublicOnly>
                }
              />
              <Route
                path="/register"
                element={
                  <PublicOnly>
                    <RegisterPage />
                  </PublicOnly>
                }
              />

              <Route
                path="/home"
                element={
                  <RequirePatient>
                    <HomePage />
                  </RequirePatient>
                }
              />
              <Route
                path="/book/clinics"
                element={
                  <RequirePatient>
                    <ChooseClinicPage />
                  </RequirePatient>
                }
              />
              <Route
                path="/book/clinics/:clinicId/doctors"
                element={
                  <RequirePatient>
                    <ChooseDoctorPage />
                  </RequirePatient>
                }
              />
              <Route
                path="/book/clinics/:clinicId/doctors/:doctorId/slots"
                element={
                  <RequirePatient>
                    <ChooseSlotPage />
                  </RequirePatient>
                }
              />
              <Route
                path="/book/confirm"
                element={
                  <RequirePatient>
                    <ConfirmBookingPage />
                  </RequirePatient>
                }
              />
              <Route
                path="/appointments/:id"
                element={
                  <RequirePatient>
                    <AppointmentDetailPage />
                  </RequirePatient>
                }
              />
              <Route
                path="/appointments/:id/reschedule"
                element={
                  <RequirePatient>
                    <ReschedulePage />
                  </RequirePatient>
                }
              />
              <Route
                path="/appointments/:id/check-in"
                element={
                  <RequirePatient>
                    <CheckInPage />
                  </RequirePatient>
                }
              />
              <Route
                path="/appointments/:id/feedback"
                element={
                  <RequirePatient>
                    <FeedbackPage />
                  </RequirePatient>
                }
              />
              <Route
                path="/queue"
                element={
                  <RequirePatient>
                    <LiveQueuePage />
                  </RequirePatient>
                }
              />
              <Route
                path="/alerts"
                element={
                  <RequirePatient>
                    <AlertsPage />
                  </RequirePatient>
                }
              />
              <Route
                path="/tips"
                element={
                  <RequirePatient>
                    <TipsPage />
                  </RequirePatient>
                }
              />
              <Route
                path="/profile"
                element={
                  <RequirePatient>
                    <ProfilePage />
                  </RequirePatient>
                }
              />
              <Route
                path="/reception"
                element={
                  <RequireReception>
                    <ReceptionDashboardPage />
                  </RequireReception>
                }
              />
              <Route
                path="/doctor"
                element={
                  <RequireDoctor>
                    <DoctorDashboardPage />
                  </RequireDoctor>
                }
              />
              <Route
                path="/staff-status"
                element={
                  <RequireStaff>
                    <StaffStatusPage />
                  </RequireStaff>
                }
              />

              <Route path="*" element={<Navigate to="/home" replace />} />
            </Routes>
          </BrowserRouter>
        </SocketProvider>
      </CatalogProvider>
    </AuthProvider>
  );
}

export default App;
