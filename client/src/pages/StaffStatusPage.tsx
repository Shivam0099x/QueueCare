import { useNavigate } from 'react-router-dom';
import { BtnPrimary, BtnSecondary, Icon } from '../components/ui';
import { useAuth } from '../context/AuthContext';

export function StaffStatusPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <main className="min-h-dvh bg-bg text-text flex items-center justify-center px-4 py-10">
      <div className="max-w-[420px] w-full bg-surface rounded-2xl border border-border-subtle p-6 shadow-sm flex flex-col gap-4 text-center">
        <div className="w-12 h-12 rounded-xl bg-accent-bg text-primary flex items-center justify-center mx-auto">
          <Icon name="medical_services" className="text-[26px]" />
        </div>
        <h1 className="text-[22px] font-bold text-text">Signed in as {user?.name}</h1>
        <p className="text-[14px] text-text-muted leading-relaxed">
          Role: <span className="font-semibold text-text">{user?.role}</span>. All Patient (`A1`–`A17`, `M1`–`M3`), Reception (`B1`–`B8`), and Doctor (`C1`–`C5`) screens from Stitch are active. Clinic Admin settings remain deferred per `UI.md`.
        </p>
        {user?.role === 'clinic_admin' && (
          <BtnPrimary onClick={() => navigate('/reception')}>
            Open Reception Front Desk
          </BtnPrimary>
        )}
        <BtnSecondary onClick={() => void handleLogout()}>Sign out</BtnSecondary>
      </div>
    </main>
  );
}
