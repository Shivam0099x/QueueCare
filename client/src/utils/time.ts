import { DateTime } from 'luxon';
import type { OpeningHour } from '../types/api';

const DEFAULT_TZ = 'Asia/Kolkata';

export function formatMinutesOfDay(minute: number): string {
  const hrs = Math.floor(minute / 60);
  const mins = minute % 60;
  const period = hrs >= 12 ? 'PM' : 'AM';
  const displayHour = hrs % 12 === 0 ? 12 : hrs % 12;
  return `${String(displayHour).padStart(2, '0')}:${String(mins).padStart(2, '0')} ${period}`;
}

export function todayOpeningLabel(openingHours: OpeningHour[], timezone = DEFAULT_TZ): string {
  const now = DateTime.now().setZone(timezone);
  const luxonToJsDay = now.weekday === 7 ? 0 : now.weekday; // 0=Sunday
  const todayRule = openingHours.find(h => h.dayOfWeek === luxonToJsDay);
  if (!todayRule) return 'Closed today';
  return `Open today ${formatMinutesOfDay(todayRule.startMinute)} – ${formatMinutesOfDay(todayRule.endMinute)}`;
}

export function clinicLocalToday(timezone = DEFAULT_TZ): string {
  return DateTime.now().setZone(timezone).toISODate()!;
}

export function clinicLocalDateRange(days = 14, timezone = DEFAULT_TZ): { from: string; to: string; dates: string[] } {
  const start = DateTime.now().setZone(timezone).startOf('day');
  const dates: string[] = [];
  for (let i = 0; i < days; i++) {
    dates.push(start.plus({ days: i }).toISODate()!);
  }
  return {
    from: dates[0]!,
    to: dates[dates.length - 1]!,
    dates,
  };
}

export function formatDateChip(localDate: string, timezone = DEFAULT_TZ): { dayLabel: string; dateLabel: string; isToday: boolean } {
  const today = clinicLocalToday(timezone);
  const dt = DateTime.fromISO(localDate, { zone: timezone });
  const isToday = localDate === today;
  const tomorrow = DateTime.fromISO(today, { zone: timezone }).plus({ days: 1 }).toISODate();
  const dayLabel = isToday ? 'Today' : localDate === tomorrow ? 'Tomorrow' : dt.toFormat('ccc');
  return {
    dayLabel,
    dateLabel: dt.toFormat('d MMM'),
    isToday,
  };
}

export function formatSlotTime(iso: string, timezone = DEFAULT_TZ): string {
  return DateTime.fromISO(iso, { zone: 'utc' }).setZone(timezone).toFormat('hh:mm a');
}

export function formatSlotRange(startIso: string, endIso: string, timezone = DEFAULT_TZ): string {
  const s = DateTime.fromISO(startIso, { zone: 'utc' }).setZone(timezone);
  const e = DateTime.fromISO(endIso, { zone: 'utc' }).setZone(timezone);
  return `${s.toFormat('h:mm')} – ${e.toFormat('h:mm a')}`;
}

export function formatVisitDayAndRange(startIso: string, endIso: string, timezone = DEFAULT_TZ): { dayText: string; timeRange: string } {
  const s = DateTime.fromISO(startIso, { zone: 'utc' }).setZone(timezone);
  const today = clinicLocalToday(timezone);
  const tomorrow = DateTime.fromISO(today, { zone: timezone }).plus({ days: 1 }).toISODate();
  const local = s.toISODate();
  const prefix = local === today ? 'Today' : local === tomorrow ? 'Tomorrow' : s.toFormat('ccc');
  return {
    dayText: `${prefix}, ${s.toFormat('d MMM')}`,
    timeRange: formatSlotRange(startIso, endIso, timezone),
  };
}

export function slotPeriod(startIso: string, timezone = DEFAULT_TZ): 'morning' | 'afternoon' | 'evening' {
  const hour = DateTime.fromISO(startIso, { zone: 'utc' }).setZone(timezone).hour;
  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  return 'evening';
}

export function isWithinCheckInWindow(startIso: string, nowMs = Date.now()): { open: boolean; tooEarly: boolean; pastGrace: boolean; opensAtText: string } {
  const startMs = Date.parse(startIso);
  const sixtyMin = 60 * 60_000;
  const fifteenMin = 15 * 60_000;
  const tooEarly = nowMs < startMs - sixtyMin;
  const pastGrace = nowMs > startMs + fifteenMin;
  const opensAt = DateTime.fromMillis(startMs - sixtyMin).toFormat('h:mm a');
  return {
    open: !tooEarly && !pastGrace,
    tooEarly,
    pastGrace,
    opensAtText: opensAt,
  };
}

export function isWithinSelfCancelCutoff(startIso: string, nowMs = Date.now()): boolean {
  const startMs = Date.parse(startIso);
  return nowMs >= startMs - 30 * 60_000;
}

export function formatRelativeTime(iso: string): string {
  const dt = DateTime.fromISO(iso);
  const diffMin = Math.floor((Date.now() - dt.toMillis()) / 60_000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return dt.toFormat('d MMM');
}

export function ordinalPosition(pos: number): string {
  const mod100 = pos % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${pos}th`;
  switch (pos % 10) {
    case 1:
      return `${pos}st`;
    case 2:
      return `${pos}nd`;
    case 3:
      return `${pos}rd`;
    default:
      return `${pos}th`;
  }
}

export function formatWaitLabel(
  estimate: { estimatedMinutes: number; label: string } | null | undefined,
  fallback = 'Calculating...'
): string {
  if (!estimate) return fallback;
  if (estimate.estimatedMinutes <= 0 || estimate.label.trim().toLowerCase() === 'now') {
    return 'Any moment now';
  }
  return estimate.label;
}

export function formatIndianPhoneInput(raw: string): string {
  let digits = raw.replace(/\D/g, '');
  if (digits.startsWith('91') && digits.length > 10) {
    digits = digits.slice(2);
  }
  digits = digits.slice(0, 10);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)} ${digits.slice(5)}`;
}

export function extractIndianPhoneDigits(raw: string): string {
  let digits = raw.replace(/\D/g, '');
  if (digits.startsWith('91') && digits.length > 10) digits = digits.slice(2);
  return digits.slice(0, 10);
}

export function toIndiaE164(raw: string): string | undefined {
  const digits = extractIndianPhoneDigits(raw);
  if (digits.length !== 10) return undefined;
  return `+91${digits}`;
}

export function fromE164ToIndianDisplay(e164?: string): string {
  if (!e164) return '';
  return formatIndianPhoneInput(e164);
}

