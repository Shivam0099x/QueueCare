import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { experienceApi } from '../api/endpoints';
import { CalmWaitingIllustration } from '../assets/illustrations';
import { PatientLayout } from '../components/PatientLayout';
import { AlertBanner, BtnPrimary, Icon, SkeletonBlock } from '../components/ui';
import type { TipContext, TipItem } from '../types/api';
import { friendlyErrorMessage } from '../utils/errors';

const CONTEXTS: Array<{ key: TipContext; label: string }> = [
  { key: 'waiting', label: 'Waiting' },
  { key: 'breathing', label: 'Breathing' },
  { key: 'what_to_expect', label: 'What to expect' },
  { key: 'after_visit', label: 'After visit' },
];

export function TipsPage() {
  const [context, setContext] = useState<TipContext>('waiting');
  const [tips, setTips] = useState<TipItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // 30-second breathing exercise (4s inhale / 4s hold / 4s exhale)
  const [breathingActive, setBreathingActive] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(30);

  const loadTips = useCallback(async (ctx: TipContext) => {
    setLoading(true);
    setError(null);
    try {
      const res = await experienceApi.tips(ctx);
      setTips(res.items);
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTips(context);
  }, [context, loadTips]);

  useEffect(() => {
    if (!breathingActive) return;
    const id = window.setInterval(() => {
      setSecondsLeft(prev => {
        if (prev <= 1) {
          setBreathingActive(false);
          return 30;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [breathingActive]);

  const elapsed = 30 - secondsLeft;
  const cyclePos = elapsed % 12;
  const phase =
    !breathingActive
      ? { text: 'Breathe in', timer: '4s', scale: 'scale-100' }
      : cyclePos < 4
        ? { text: 'Breathe in', timer: `${4 - cyclePos}s`, scale: 'scale-115' }
        : cyclePos < 8
          ? { text: 'Hold', timer: `${8 - cyclePos}s`, scale: 'scale-110' }
          : { text: 'Breathe out', timer: `${12 - cyclePos}s`, scale: 'scale-95' };

  return (
    <PatientLayout title="Calm Waiting" showBack hideTabs maxWidthClass="max-w-[720px]">
      <div className="flex flex-col gap-5">
        {/* Context Filter Pills */}
        <div className="-mx-4 px-4 md:mx-0 md:px-0 flex md:flex-wrap items-center gap-2 overflow-x-auto md:overflow-visible no-scrollbar pb-1">
          {CONTEXTS.map(c => {
            const active = context === c.key;
            return (
              <button
                key={c.key}
                type="button"
                onClick={() => setContext(c.key)}
                className={`min-h-[44px] px-4 rounded-full text-[14px] font-semibold shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'bg-surface border border-border-subtle text-text hover:bg-surface-alt'
                }`}
              >
                {c.label}
              </button>
            );
          })}
        </div>

        {/* Interactive Breathing Card */}
        {(context === 'breathing' || context === 'waiting') && (
          <section className="bg-surface rounded-2xl border border-border-subtle p-5 md:p-6 shadow-sm flex flex-col items-center gap-4">
            <div className="w-full flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 text-primary">
                <Icon name="self_improvement" filled className="text-[20px]" />
                <span className="text-[12px] font-bold uppercase tracking-wider">Mindful pause</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-[12px] font-semibold text-text-muted tabular-nums">
                  4s · 4s · 4s
                </span>
                <CalmWaitingIllustration className="w-12 h-12 hidden sm:block shrink-0" />
              </div>
            </div>

            <div className="relative w-40 h-40 my-2 flex items-center justify-center">
              <div
                className={`absolute w-36 h-36 rounded-full bg-accent-bg/70 transition-transform duration-1000 ease-in-out ${phase.scale}`}
              />
              <div className="relative w-26 h-26 rounded-full bg-accent-bg flex flex-col items-center justify-center text-center shadow-sm">
                <span className="text-[16px] font-bold text-accent-text">{phase.text}</span>
                <span className="text-[13px] font-semibold text-primary tabular-nums mt-0.5">
                  {phase.timer}
                </span>
              </div>
            </div>

            <p className="text-[14px] text-text-muted text-center max-w-[260px]">
              Slow, steady breaths help calm your nervous system while you wait.
            </p>

            <BtnPrimary
              onClick={() => {
                if (breathingActive) {
                  setBreathingActive(false);
                } else {
                  setSecondsLeft(30);
                  setBreathingActive(true);
                }
              }}
            >
              <Icon name={breathingActive ? 'pause_circle' : 'play_circle'} filled className="text-[20px]" />
              <span>
                {breathingActive ? `Pause (${secondsLeft}s)` : 'Start 30s breathing pause'}
              </span>
            </BtnPrimary>
          </section>
        )}

        {error && (
          <AlertBanner
            tone="danger"
            message={error}
            actionLabel="Retry"
            onAction={() => void loadTips(context)}
          />
        )}

        {/* Tips List */}
        <section className="flex flex-col">
          <h2 className="text-[17px] font-bold text-text mb-1">A calm pause while you wait</h2>
          {loading ? (
            <div className="flex flex-col gap-3 mt-2">
              <SkeletonBlock className="h-16 rounded-xl" />
              <SkeletonBlock className="h-16 rounded-xl" />
            </div>
          ) : tips.length === 0 ? (
            <p className="text-[14px] text-text-muted py-4">
              No tips in this topic yet — try &apos;Waiting&apos; or &apos;Breathing&apos;.
            </p>
          ) : (
            <div className="flex flex-col divide-y divide-border-subtle">
              {tips.map(t => (
                <div key={t.id} className="py-4 flex items-start gap-3">
                  <div className="w-9 h-9 rounded-full bg-accent-bg text-primary flex items-center justify-center shrink-0 mt-0.5">
                    <Icon name="spa" className="text-[19px]" />
                  </div>
                  <p className="text-[15px] text-text leading-relaxed">{t.text}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="flex items-center justify-between text-[12px] text-text-muted pt-2 border-t border-border-subtle">
          <span>General wellness tips — ask your doctor for medical advice.</span>
          <Link to="/profile" className="font-semibold text-primary hover:underline shrink-0 ml-2">
            Language
          </Link>
        </div>
      </div>
    </PatientLayout>
  );
}
