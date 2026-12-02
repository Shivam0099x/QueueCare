import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authApi } from '../api/endpoints';
import { friendlyErrorMessage } from '../utils/errors';
import { useAuth } from '../context/AuthContext';
import { AlertBanner, BtnPrimary, Icon } from '../components/ui';

function normalizeLoginContact(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.includes('@')) return trimmed.toLowerCase();
  const digits = trimmed.replace(/[\s()-]/g, '');
  if (digits.startsWith('+')) return digits;
  if (/^\d{10}$/.test(digits)) return `+91${digits}`;
  if (/^91\d{10}$/.test(digits)) return `+${digits}`;
  return trimmed.toLowerCase();
}

export function LoginPage() {
  const navigate = useNavigate();
  const { loginWithTokens } = useAuth();

  const [contact, setContact] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!contact.trim() || !password) {
      setErrorMessage('Please enter both your phone or email and your password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await authApi.login({
        contact: normalizeLoginContact(contact),
        password,
      });
      const fullUser = await loginWithTokens(res.user, res.accessToken);
      if (fullUser.role === 'patient') {
        navigate('/home', { replace: true });
      } else if (fullUser.role === 'receptionist') {
        navigate('/reception', { replace: true });
      } else if (fullUser.role === 'doctor') {
        navigate('/doctor', { replace: true });
      } else {
        navigate('/staff-status', { replace: true });
      }
    } catch (err) {
      setErrorMessage(friendlyErrorMessage(err, 'login'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-dvh bg-bg text-text flex flex-col justify-center px-4 py-8 pt-safe pb-safe">
      <div className="w-full max-w-[400px] mx-auto flex flex-col gap-6">
        <div className="flex flex-col items-start gap-3">
          <div className="w-12 h-12 rounded-xl bg-accent-bg text-primary flex items-center justify-center shadow-sm">
            <Icon name="spa" filled className="text-[26px]" />
          </div>
          <div className="flex flex-col gap-1">
            <h1 className="text-[24px] font-bold leading-tight tracking-tight text-text">Welcome back</h1>
            <p className="text-[15px] text-text-muted">
              Sign in to check your appointment or live queue.
            </p>
          </div>
        </div>

        {!navigator.onLine && (
          <AlertBanner tone="warn" message="Offline—check your connection to sign in." />
        )}
        {errorMessage && <AlertBanner tone="danger" message={errorMessage} />}

        <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="identifier" className="text-[14px] font-semibold text-text">
              Phone or email
            </label>
            <input
              id="identifier"
              type="text"
              autoComplete="username"
              placeholder="aarav.sharma@example.com or 98765 43210"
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

          <div className="bg-surface-alt rounded-xl p-3 flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-accent-bg text-primary flex items-center justify-center shrink-0">
              <Icon name="sync" filled className="text-[18px]" />
            </div>
            <p className="text-[13px] text-text-muted leading-snug">
              Your live queue status and active tokens sync automatically once you sign in.
            </p>
          </div>

          <BtnPrimary type="submit" loading={submitting} loadingText="Signing in..." disabled={!navigator.onLine}>
            Sign in
          </BtnPrimary>
        </form>

        <p className="text-center text-[14px] text-text-muted pt-2">
          New here?{' '}
          <Link to="/register" className="font-semibold text-primary hover:underline">
            Create a patient account
          </Link>
        </p>
      </div>
    </main>
  );
}
