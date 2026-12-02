import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authApi } from '../api/endpoints';
import { ApiClientError, friendlyErrorMessage } from '../utils/errors';
import { useAuth } from '../context/AuthContext';
import { AlertBanner, BtnPrimary, Icon } from '../components/ui';

function normalizePhone(raw: string): string {
  const cleaned = raw.replace(/[\s()-]/g, '');
  if (!cleaned) return '';
  if (cleaned.startsWith('+')) return cleaned;
  if (/^\d{10}$/.test(cleaned)) return `+91${cleaned}`;
  if (/^91\d{10}$/.test(cleaned)) return `+${cleaned}`;
  return cleaned;
}

export function RegisterPage() {
  const navigate = useNavigate();
  const { loginWithTokens } = useAuth();

  const [name, setName] = useState('');
  const [mode, setMode] = useState<'phone' | 'email'>('phone');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);
  const [isContactTaken, setIsContactTaken] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setContactError(null);
    setIsContactTaken(false);
    setBannerError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setBannerError('Please enter your full name.');
      return;
    }

    const normalizedPhone = mode === 'phone' ? normalizePhone(phone.trim()) : undefined;
    const trimmedEmail = mode === 'email' ? email.trim().toLowerCase() : undefined;

    if (mode === 'phone' && (!normalizedPhone || !/^\+[1-9]\d{7,14}$/.test(normalizedPhone))) {
      setContactError('Please enter a valid 10-digit mobile number or international number with +.');
      return;
    }
    if (mode === 'email' && (!trimmedEmail || !trimmedEmail.includes('@'))) {
      setContactError('Please enter a valid email address.');
      return;
    }
    if (password.length < 10) {
      setBannerError('Password needs at least 10 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await authApi.register({
        name: trimmedName,
        ...(normalizedPhone ? { phone: normalizedPhone } : {}),
        ...(trimmedEmail ? { email: trimmedEmail } : {}),
        password,
      });
      await loginWithTokens(res.user, res.accessToken);
      navigate('/home', { replace: true });
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'CONTACT_TAKEN') {
        setIsContactTaken(true);
        setContactError(
          mode === 'phone'
            ? 'An account with this number already exists.'
            : 'An account with this email already exists.'
        );
      } else {
        setBannerError(friendlyErrorMessage(err, 'register'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-dvh bg-bg text-text flex flex-col justify-center px-4 py-8 pt-safe pb-safe">
      <div className="w-full max-w-[400px] mx-auto flex flex-col gap-6">
        <div className="flex flex-col items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-accent-bg text-accent-text flex items-center justify-center shadow-sm">
            <Icon name="eco" filled className="text-[24px]" />
          </div>
          <div className="flex flex-col gap-1">
            <h1 className="text-[24px] font-bold leading-tight tracking-tight text-text">
              Welcome! Let&apos;s get you set up
            </h1>
            <p className="text-[15px] text-text-muted">
              Just your name, a way to reach you, and a password.
            </p>
          </div>
        </div>

        {!navigator.onLine && (
          <AlertBanner tone="warn" message="You're offline. Reconnect to create an account." />
        )}
        {bannerError && <AlertBanner tone="danger" message={bannerError} />}

        <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="full-name" className="text-[14px] font-semibold text-text">
              Full name
            </label>
            <input
              id="full-name"
              type="text"
              autoComplete="name"
              required
              placeholder="Aarav Sharma"
              value={name}
              onChange={e => setName(e.target.value)}
              className="h-12 px-4 rounded-xl bg-surface border border-border-strong text-[16px] text-text placeholder:text-text-muted/70 focus:border-primary focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-2.5">
            <div
              role="tablist"
              aria-label="Contact method"
              className="bg-surface-alt rounded-xl p-1 grid grid-cols-2 gap-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'phone'}
                onClick={() => {
                  setMode('phone');
                  setContactError(null);
                  setIsContactTaken(false);
                }}
                className={`min-h-[44px] rounded-lg text-[14px] font-semibold transition-all cursor-pointer ${
                  mode === 'phone'
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'text-text-muted hover:text-text'
                }`}
              >
                Phone
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'email'}
                onClick={() => {
                  setMode('email');
                  setContactError(null);
                  setIsContactTaken(false);
                }}
                className={`min-h-[44px] rounded-lg text-[14px] font-semibold transition-all cursor-pointer ${
                  mode === 'email'
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'text-text-muted hover:text-text'
                }`}
              >
                Email
              </button>
            </div>

            {mode === 'phone' ? (
              <div
                className={`h-12 bg-surface rounded-xl px-4 flex items-center gap-3 border ${
                  contactError ? 'border-danger-text' : 'border-border-strong'
                } focus-within:border-primary`}
              >
                <span className="text-[15px] font-semibold text-text tabular-nums shrink-0">+91</span>
                <div className="w-px h-5 bg-border-subtle shrink-0" />
                <input
                  id="phone-input"
                  type="tel"
                  autoComplete="tel-national"
                  placeholder="98765 43210"
                  value={phone}
                  onChange={e => {
                    setPhone(e.target.value);
                    setContactError(null);
                    setIsContactTaken(false);
                  }}
                  className="w-full bg-transparent text-[16px] text-text tabular-nums placeholder:text-text-muted/70 focus:outline-none"
                />
              </div>
            ) : (
              <input
                id="email-input"
                type="email"
                autoComplete="email"
                placeholder="aarav.sharma@example.com"
                value={email}
                onChange={e => {
                  setEmail(e.target.value);
                  setContactError(null);
                  setIsContactTaken(false);
                }}
                className={`h-12 px-4 rounded-xl bg-surface border ${
                  contactError ? 'border-danger-text' : 'border-border-strong'
                } text-[16px] text-text placeholder:text-text-muted/70 focus:border-primary focus:outline-none`}
              />
            )}

            {contactError && (
              <p className="text-[13px] font-medium text-danger-text">
                {contactError}{' '}
                {isContactTaken && (
                  <Link to="/login" className="underline font-semibold ml-1">
                    Sign in instead.
                  </Link>
                )}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="password-input" className="text-[14px] font-semibold text-text">
              Password
            </label>
            <div className="h-12 bg-surface rounded-xl px-4 flex items-center gap-2 border border-border-strong focus-within:border-primary">
              <input
                id="password-input"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Create a password"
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
            <p className="text-[13px] text-text-muted">At least 10 characters</p>
          </div>

          <BtnPrimary type="submit" loading={submitting} loadingText="Creating your account..." disabled={!navigator.onLine}>
            Create account
          </BtnPrimary>
        </form>

        <p className="text-center text-[14px] text-text-muted">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-primary hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
