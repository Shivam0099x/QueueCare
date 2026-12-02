import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authApi } from '../api/endpoints';
import { WelcomeIllustration } from '../assets/illustrations';
import { AlertBanner, BtnPrimary, Icon, MobilePhoneInput } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { ApiClientError, friendlyErrorMessage } from '../utils/errors';
import { toIndiaE164 } from '../utils/time';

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

    const normalizedPhone = mode === 'phone' ? toIndiaE164(phone) : undefined;
    const trimmedEmail = mode === 'email' ? email.trim().toLowerCase() : undefined;

    if (mode === 'phone' && !normalizedPhone) {
      setContactError('Please enter your 10-digit mobile number.');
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
    <main className="min-h-dvh bg-bg text-text grid grid-cols-1 lg:grid-cols-2">
      {/* Left Desktop Welcome Panel */}
      <section className="hidden lg:flex flex-col items-center justify-center bg-accent-bg px-12 py-12 text-center border-r border-border-subtle">
        <WelcomeIllustration className="w-[clamp(220px,28vw,320px)] h-auto mb-6" />
        <h2 className="text-[28px] font-bold text-accent-text tracking-tight max-w-[380px] leading-snug">
          Care that greets you by name.
        </h2>
        <p className="text-[16px] text-text-muted mt-3 max-w-[360px]">
          Set up your account in under a minute—just your name, a contact, and a password.
        </p>
      </section>

      {/* Right Form Column */}
      <section className="flex flex-col justify-center px-4 md:px-8 py-8 pt-safe pb-safe">
        <div className="w-full max-w-[400px] mx-auto flex flex-col gap-5">
          <div className="flex lg:hidden items-center justify-between gap-3">
            <div className="w-11 h-11 rounded-xl bg-accent-bg text-accent-text flex items-center justify-center shadow-sm shrink-0">
              <Icon name="eco" filled className="text-[24px]" />
            </div>
            <WelcomeIllustration className="w-[140px] h-auto" />
          </div>

          <div className="flex flex-col gap-1">
            <h1 className="text-[24px] lg:text-[28px] font-bold leading-tight tracking-tight text-text">
              Welcome! Let&apos;s get you set up
            </h1>
            <p className="text-[15px] text-text-muted">
              Just your name, a way to reach you, and a password.
            </p>
          </div>

          {!navigator.onLine && (
            <AlertBanner tone="warn" message="You're offline. Reconnect to create an account." />
          )}
          {bannerError && <AlertBanner tone="danger" message={bannerError} />}

          <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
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
                  Mobile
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
                <MobilePhoneInput
                  id="phone-input"
                  value={phone}
                  error={Boolean(contactError)}
                  onChange={val => {
                    setPhone(val);
                    setContactError(null);
                    setIsContactTaken(false);
                  }}
                />
              ) : (
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="email-input" className="text-[14px] font-semibold text-text">
                    Email address
                  </label>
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
                </div>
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

            <BtnPrimary
              type="submit"
              fullWidthOnDesktop
              loading={submitting}
              loadingText="Creating your account..."
              disabled={!navigator.onLine}
            >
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
      </section>
    </main>
  );
}
