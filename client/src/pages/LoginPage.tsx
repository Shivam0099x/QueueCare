import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { authApi } from '../api/endpoints';
import { WelcomeIllustration } from '../assets/illustrations';
import { AlertBanner, BtnPrimary, Icon } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import type { UserRole } from '../types/api';
import { friendlyErrorMessage } from '../utils/errors';

function normalizeLoginContact(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.includes('@')) return trimmed.toLowerCase();
  const digits = trimmed.replace(/[\s()-]/g, '');
  if (digits.startsWith('+')) return digits;
  if (/^\d{10}$/.test(digits)) return `+91${digits}`;
  if (/^91\d{10}$/.test(digits)) return `+${digits}`;
  return trimmed.toLowerCase();
}

function resolvePostLoginPath(role: UserRole, from?: string): string {
  if (from) {
    if (role === 'patient' && !from.startsWith('/reception') && !from.startsWith('/doctor') && !from.startsWith('/staff-status')) {
      return from;
    }
    if ((role === 'receptionist' || role === 'clinic_admin') && from.startsWith('/reception')) {
      return from;
    }
    if (role === 'doctor' && from.startsWith('/doctor')) {
      return from;
    }
  }
  if (role === 'patient') return '/home';
  if (role === 'receptionist') return '/reception';
  if (role === 'doctor') return '/doctor';
  return '/staff-status';
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { loginWithTokens, sessionExpiredMessage, clearSessionExpiredMessage } = useAuth();

  const from = (location.state as { from?: string } | null)?.from;

  const [contact, setContact] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    clearSessionExpiredMessage();

    if (!contact.trim() || !password) {
      setErrorMessage('Please enter both your mobile number or email and your password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await authApi.login({
        contact: normalizeLoginContact(contact),
        password,
      });
      const fullUser = await loginWithTokens(res.user, res.accessToken);
      navigate(resolvePostLoginPath(fullUser.role, from), { replace: true });
    } catch (err) {
      setErrorMessage(friendlyErrorMessage(err, 'login'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-dvh bg-bg text-text grid grid-cols-1 lg:grid-cols-2">
      {/* Left Desktop Welcome Panel (50% on lg+) */}
      <section className="hidden lg:flex flex-col items-center justify-center bg-accent-bg px-12 py-12 text-center border-r border-border-subtle">
        <WelcomeIllustration className="w-[clamp(220px,28vw,320px)] h-auto mb-6" />
        <h2 className="text-[28px] font-bold text-accent-text tracking-tight max-w-[380px] leading-snug">
          Healthcare that feels like a warm welcome.
        </h2>
        <p className="text-[16px] text-text-muted mt-3 max-w-[360px]">
          Book clinic visits in seconds and follow your live token without waiting-room guesswork.
        </p>
      </section>

      {/* Right Form Column */}
      <section className="flex flex-col justify-center px-4 md:px-8 py-8 pt-safe pb-safe">
        <div className="w-full max-w-[400px] mx-auto flex flex-col gap-5">
          {/* Mobile illustration compact so CTA stays above fold at 360x640 */}
          <div className="flex lg:hidden items-center justify-between gap-3">
            <div className="w-11 h-11 rounded-xl bg-accent-bg text-primary flex items-center justify-center shadow-sm shrink-0">
              <Icon name="spa" filled className="text-[24px]" />
            </div>
            <WelcomeIllustration className="w-[140px] h-auto" />
          </div>

          <div className="flex flex-col gap-1">
            <h1 className="text-[24px] lg:text-[28px] font-bold leading-tight tracking-tight text-text">
              Welcome back
            </h1>
            <p className="text-[15px] text-text-muted">
              Sign in to check your appointment or live queue.
            </p>
          </div>

          {!navigator.onLine && (
            <AlertBanner tone="warn" message="Offline—check your connection to sign in." />
          )}
          {sessionExpiredMessage && !errorMessage && (
            <AlertBanner tone="warn" message={sessionExpiredMessage} />
          )}
          {errorMessage && <AlertBanner tone="danger" message={errorMessage} />}

          <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="identifier" className="text-[14px] font-semibold text-text">
                Mobile number or email
              </label>
              <input
                id="identifier"
                type="text"
                autoComplete="username"
                placeholder="98765 43210 or name@example.com"
                value={contact}
                onChange={e => setContact(e.target.value)}
                className="h-12 px-4 rounded-xl bg-surface border border-border-strong text-[16px] text-text placeholder:text-text-muted/70 focus:border-primary focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="password" className="text-[14px] font-semibold text-text">
                Password
              </label>
              <div className="h-12 bg-surface rounded-xl px-4 flex items-center gap-2 border border-border-strong focus-within:border-primary">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className="w-full bg-transparent text-[16px] text-text placeholder:text-text-muted/70 focus:outline-none"
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword(v => !v)}
                  className="w-11 h-11 -mr-2 flex items-center justify-center text-text-muted hover:text-text rounded-lg cursor-pointer"
                >
                  <Icon name={showPassword ? 'visibility' : 'visibility_off'} className="text-[20px]" />
                </button>
              </div>
            </div>

            <BtnPrimary
              type="submit"
              fullWidthOnDesktop
              loading={submitting}
              loadingText="Signing in..."
              disabled={!navigator.onLine}
            >
              Sign in
            </BtnPrimary>
          </form>

          <p className="text-center text-[14px] text-text-muted pt-1">
            New here?{' '}
            <Link to="/register" className="font-semibold text-primary hover:underline">
              Create a patient account
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
