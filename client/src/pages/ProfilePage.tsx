import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { PatientLayout } from '../components/PatientLayout';
import { AlertBanner, BtnPrimary, BtnSecondary, Icon } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import type { PreferredLanguage, ThemePreference } from '../types/api';
import { friendlyErrorMessage } from '../utils/errors';

const THEME_OPTIONS: Array<{ key: ThemePreference; label: string }> = [
  { key: 'auto', label: 'Auto' },
  { key: 'soft', label: 'Soft' },
  { key: 'calm', label: 'Calm' },
  { key: 'bright', label: 'Bright' },
  { key: 'maternity', label: 'Maternity' },
];

const LANGUAGE_OPTIONS: Array<{ key: PreferredLanguage; label: string }> = [
  { key: 'en', label: 'English' },
  { key: 'hi', label: 'Hindi (हिंदी)' },
  { key: 'hinglish', label: 'Hinglish' },
];

const ACCESSIBILITY_TAGS = ['Wheelchair access', 'Large text', 'Hearing support'];

export function ProfilePage() {
  const navigate = useNavigate();
  const { user, updateProfile, setResolvedTheme, logout } = useAuth();

  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [themePreference, setThemePreference] = useState<ThemePreference>(user?.themePreference ?? 'auto');
  const [preferredLanguage, setPreferredLanguage] = useState<PreferredLanguage>(user?.preferredLanguage ?? 'en');
  const [travelMinutes, setTravelMinutes] = useState<number>(user?.travelMinutes ?? 10);

  const [showOptional, setShowOptional] = useState(false);
  const [dateOfBirth, setDateOfBirth] = useState(user?.dateOfBirth ? user.dateOfBirth.slice(0, 10) : '');
  const [gender, setGender] = useState(user?.gender ?? '');
  const [accessibilityNeeds, setAccessibilityNeeds] = useState<string[]>(user?.accessibilityNeeds ?? []);

  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleThemeSelect = (key: ThemePreference) => {
    setThemePreference(key);
    if (key !== 'auto') {
      setResolvedTheme(key);
    } else {
      setResolvedTheme('soft');
    }
  };

  const toggleAccessibility = (tag: string) => {
    setAccessibilityNeeds(prev =>
      prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]
    );
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedBanner(null);

    try {
      const patch: Parameters<typeof updateProfile>[0] = {
        name: name.trim(),
        themePreference,
        preferredLanguage,
        travelMinutes,
      };
      if (phone.trim()) patch.phone = phone.trim();
      if (email.trim()) patch.email = email.trim().toLowerCase();
      if (dateOfBirth) patch.dateOfBirth = new Date(`${dateOfBirth}T00:00:00.000Z`).toISOString();
      if (gender.trim()) patch.gender = gender.trim();
      if (accessibilityNeeds.length > 0) patch.accessibilityNeeds = accessibilityNeeds;

      await updateProfile(patch);
      setSavedBanner('Your preferences have been saved.');
    } catch (err) {
      setError(friendlyErrorMessage(err, 'profile'));
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <PatientLayout title="Profile & preferences">
      <form onSubmit={handleSave} className="flex flex-col gap-5">
        <div>
          <h2 className="text-[24px] font-bold text-text">Profile &amp; preferences</h2>
          <p className="text-[14px] text-text-muted mt-1">
            Manage your clinic contact details and tailored visit experience.
          </p>
        </div>

        {savedBanner && <AlertBanner tone="success" message={savedBanner} />}
        {error && <AlertBanner tone="danger" message={error} />}

        {/* Single White Rounded Card: Basic Contact */}
        <section className="bg-surface rounded-2xl border border-border-subtle p-4 shadow-sm flex flex-col gap-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-accent-bg text-accent-text">
              Patient Contact
            </span>
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="profile-name" className="text-[13px] font-semibold text-text-muted">
              Full name
            </label>
            <input
              id="profile-name"
              type="text"
              required
              value={name}
              onChange={e => setName(e.target.value)}
              className="h-11 px-3.5 rounded-xl bg-surface border border-border-strong text-[16px] text-text focus:border-primary focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="profile-phone" className="text-[13px] font-semibold text-text-muted">
              Phone (E.164, e.g. +919876543210)
            </label>
            <input
              id="profile-phone"
              type="tel"
              value={phone}
              placeholder="+919876543210"
              onChange={e => setPhone(e.target.value)}
              className="h-11 px-3.5 rounded-xl bg-surface border border-border-strong text-[16px] text-text tabular-nums focus:border-primary focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="profile-email" className="text-[13px] font-semibold text-text-muted">
              Email address
            </label>
            <input
              id="profile-email"
              type="email"
              value={email}
              placeholder="name@example.com"
              onChange={e => setEmail(e.target.value)}
              className="h-11 px-3.5 rounded-xl bg-surface border border-border-strong text-[16px] text-text focus:border-primary focus:outline-none"
            />
          </div>
        </section>

        {/* Theme Preference */}
        <section className="border-t border-border-subtle pt-4 flex flex-col gap-2">
          <h3 className="text-[16px] font-bold text-text">App look</h3>
          <p className="text-[13px] text-text-muted">
            Auto adapts gently to your visit (for example, baby-friendly colours for pregnancy visits). Pick any look anytime.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            {THEME_OPTIONS.map(opt => {
              const selected = themePreference === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => handleThemeSelect(opt.key)}
                  className={`min-h-[40px] px-4 rounded-full text-[14px] font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                    selected
                      ? 'bg-primary text-on-primary shadow-sm'
                      : 'bg-surface border border-border-subtle text-text hover:border-border-strong'
                  }`}
                >
                  {selected && <Icon name="check" className="text-[16px]" />}
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Language */}
        <section className="border-t border-border-subtle pt-4 flex flex-col gap-2">
          <h3 className="text-[16px] font-bold text-text">Language</h3>
          <p className="text-[13px] text-text-muted">Used for calm waiting tips and visit guidance.</p>
          <div className="flex flex-wrap gap-2 pt-1">
            {LANGUAGE_OPTIONS.map(opt => {
              const selected = preferredLanguage === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setPreferredLanguage(opt.key)}
                  className={`min-h-[40px] px-4 rounded-full text-[14px] font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                    selected
                      ? 'bg-primary text-on-primary shadow-sm'
                      : 'bg-surface border border-border-subtle text-text hover:border-border-strong'
                  }`}
                >
                  {selected && <Icon name="check" className="text-[16px]" />}
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Travel minutes stepper */}
        <section className="border-t border-border-subtle pt-4 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-[16px] font-bold text-text">Travel time to clinic</h3>
            <p className="text-[13px] text-text-muted">
              Used only to send a friendly &apos;time to leave&apos; reminder.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              aria-label="Decrease travel minutes"
              onClick={() => setTravelMinutes(m => Math.max(5, m - 5))}
              className="w-11 h-11 rounded-xl bg-surface border border-border-subtle flex items-center justify-center font-bold text-text cursor-pointer"
            >
              −
            </button>
            <span className="w-16 text-center text-[15px] font-bold tabular-nums">
              {travelMinutes} min
            </span>
            <button
              type="button"
              aria-label="Increase travel minutes"
              onClick={() => setTravelMinutes(m => Math.min(90, m + 5))}
              className="w-11 h-11 rounded-xl bg-surface border border-border-subtle flex items-center justify-center font-bold text-text cursor-pointer"
            >
              +
            </button>
          </div>
        </section>

        {/* Collapsible Optional Details */}
        <section className="border-t border-border-subtle pt-3">
          <button
            type="button"
            onClick={() => setShowOptional(v => !v)}
            className="w-full flex items-center justify-between py-2 text-[15px] font-semibold text-text cursor-pointer min-h-[44px]"
          >
            <span>Optional details (skip anytime)</span>
            <Icon name={showOptional ? 'expand_less' : 'expand_more'} className="text-[20px]" />
          </button>

          {showOptional && (
            <div className="mt-2 flex flex-col gap-4 pb-2">
              <div className="flex flex-col gap-1">
                <label htmlFor="dob" className="text-[13px] font-semibold text-text-muted">
                  Date of birth
                </label>
                <input
                  id="dob"
                  type="date"
                  value={dateOfBirth}
                  onChange={e => setDateOfBirth(e.target.value)}
                  className="h-11 px-3.5 rounded-xl bg-surface border border-border-strong text-[15px] text-text"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="gender" className="text-[13px] font-semibold text-text-muted">
                  Gender (self-described, optional)
                </label>
                <input
                  id="gender"
                  type="text"
                  maxLength={80}
                  value={gender}
                  placeholder="Optional"
                  onChange={e => setGender(e.target.value)}
                  className="h-11 px-3.5 rounded-xl bg-surface border border-border-strong text-[15px] text-text"
                />
                <span className="text-[12px] text-text-muted">
                  Optional — never used to force a theme or change queue order.
                </span>
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-[13px] font-semibold text-text-muted">Accessibility needs</span>
                <div className="flex flex-wrap gap-2">
                  {ACCESSIBILITY_TAGS.map(tag => {
                    const active = accessibilityNeeds.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleAccessibility(tag)}
                        className={`min-h-[40px] px-3.5 rounded-full text-[13px] font-semibold cursor-pointer ${
                          active
                            ? 'bg-accent-bg border border-primary text-accent-text'
                            : 'bg-surface border border-border-subtle text-text-muted'
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </section>

        <BtnPrimary type="submit" loading={saving} loadingText="Saving..." disabled={!navigator.onLine}>
          Save preferences
        </BtnPrimary>

        <BtnSecondary onClick={() => void handleSignOut()}>
          <Icon name="logout" className="text-[18px]" />
          <span>Sign out</span>
        </BtnSecondary>
      </form>
    </PatientLayout>
  );
}
