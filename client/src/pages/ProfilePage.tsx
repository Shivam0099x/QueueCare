import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { PatientLayout } from '../components/PatientLayout';
import { AlertBanner, BtnPrimary, BtnSecondary, Icon, MobilePhoneInput } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import type { PreferredLanguage, ThemePreference } from '../types/api';
import { friendlyErrorMessage } from '../utils/errors';
import { fromE164ToIndianDisplay, toIndiaE164 } from '../utils/time';

const THEME_OPTIONS: Array<{
  key: ThemePreference;
  label: string;
  primarySwatch: string;
  bgSwatch: string;
}> = [
  { key: 'auto', label: 'Auto', primarySwatch: '#1E6B52', bgSwatch: '#E6F2ED' },
  { key: 'soft', label: 'Soft', primarySwatch: '#1E6B52', bgSwatch: '#FAF8F5' },
  { key: 'calm', label: 'Calm', primarySwatch: '#1B5E8A', bgSwatch: '#F4F7FA' },
  { key: 'bright', label: 'Bright', primarySwatch: '#0E6B6B', bgSwatch: '#FFFDF7' },
  { key: 'maternity', label: 'Maternity', primarySwatch: '#9B3D57', bgSwatch: '#FDF8F6' },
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
  const [phone, setPhone] = useState(fromE164ToIndianDisplay(user?.phone));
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
      if (phone.trim()) {
        const normalizedPhone = toIndiaE164(phone);
        if (!normalizedPhone) {
          setError('Please enter a valid 10-digit mobile number.');
          setSaving(false);
          return;
        }
        patch.phone = normalizedPhone;
      }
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

  const scrollToSection = (sectionId: string, openOptional = false) => {
    if (openOptional) setShowOptional(true);
    window.setTimeout(() => {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, openOptional ? 40 : 0);
  };

  return (
    <PatientLayout title="Profile & preferences">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left desktop section anchor list */}
        <aside className="hidden lg:flex lg:col-span-4 flex-col gap-1 sticky top-24 bg-surface rounded-2xl border border-border-subtle p-3 shadow-sm">
          <p className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-text-muted">
            On this page
          </p>
          <button
            type="button"
            onClick={() => scrollToSection('details')}
            className="min-h-[44px] px-3 rounded-xl text-left text-[14px] font-semibold text-text hover:bg-surface-alt hover:text-primary flex items-center gap-2.5 cursor-pointer"
          >
            <Icon name="person" className="text-[18px] text-primary" />
            <span>Contact details</span>
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('look')}
            className="min-h-[44px] px-3 rounded-xl text-left text-[14px] font-semibold text-text hover:bg-surface-alt hover:text-primary flex items-center gap-2.5 cursor-pointer"
          >
            <Icon name="palette" className="text-[18px] text-primary" />
            <span>App look</span>
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('language')}
            className="min-h-[44px] px-3 rounded-xl text-left text-[14px] font-semibold text-text hover:bg-surface-alt hover:text-primary flex items-center gap-2.5 cursor-pointer"
          >
            <Icon name="translate" className="text-[18px] text-primary" />
            <span>Language &amp; travel</span>
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('optional', true)}
            className="min-h-[44px] px-3 rounded-xl text-left text-[14px] font-semibold text-text hover:bg-surface-alt hover:text-primary flex items-center gap-2.5 cursor-pointer"
          >
            <Icon name="accessibility_new" className="text-[18px] text-primary" />
            <span>Optional details</span>
          </button>
        </aside>

        {/* Form column */}
        <form onSubmit={handleSave} className="lg:col-span-8 max-w-[560px] w-full flex flex-col gap-5">
          <div>
            <h2 className="text-[24px] font-bold text-text">Profile &amp; preferences</h2>
            <p className="text-[14px] text-text-muted mt-1">
              Manage your clinic contact details and tailored visit experience.
            </p>
          </div>

          {savedBanner && <AlertBanner tone="success" message={savedBanner} />}
          {error && <AlertBanner tone="danger" message={error} />}

          {/* Single White Rounded Card: Contact Details */}
          <section
            id="details"
            className="scroll-mt-24 bg-surface rounded-2xl border border-border-subtle p-4 md:p-5 shadow-sm flex flex-col gap-3.5"
          >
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

            <MobilePhoneInput
              id="profile-phone"
              label="Mobile number"
              value={phone}
              onChange={setPhone}
            />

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
          <section id="look" className="scroll-mt-24 border-t border-border-subtle pt-4 flex flex-col gap-2">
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
                    className={`min-h-[44px] px-4 rounded-full text-[14px] font-semibold inline-flex items-center gap-2 transition-all cursor-pointer ${
                      selected
                        ? 'bg-primary text-on-primary shadow-sm'
                        : 'bg-surface border border-border-subtle text-text hover:border-border-strong'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="inline-flex items-center -space-x-1 shrink-0"
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-white/70"
                        style={{ backgroundColor: opt.bgSwatch }}
                      />
                      <span
                        className="w-3 h-3 rounded-full border border-white/70"
                        style={{ backgroundColor: opt.primarySwatch }}
                      />
                    </span>
                    <span>{opt.label}</span>
                    {selected && <Icon name="check" className="text-[16px]" />}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Language */}
          <section id="language" className="scroll-mt-24 border-t border-border-subtle pt-4 flex flex-col gap-2">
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
                    className={`min-h-[44px] px-4 rounded-full text-[14px] font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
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
          <section id="optional" className="scroll-mt-24 border-t border-border-subtle pt-3">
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

          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <BtnPrimary type="submit" loading={saving} loadingText="Saving..." disabled={!navigator.onLine}>
              Save preferences
            </BtnPrimary>

            <BtnSecondary onClick={() => void handleSignOut()}>
              <Icon name="logout" className="text-[18px]" />
              <span>Sign out</span>
            </BtnSecondary>
          </div>
        </form>
      </div>
    </PatientLayout>
  );
}
