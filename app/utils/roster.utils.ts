import type { AvailabilityStatus, HourWindow, RosterMember } from '../types/dashboard.types';
import type { AvailabilityException, Weekday } from '../types/availability.types';
import { addDays, dateKeyIn, dayOfWeek, freeUntilLabel, isFreeNow, sanitizeExceptions } from './availability.utils';

/** The availability blob as stored today: a weekly pattern, one working window, and dated overrides */
export type RosterAvailability = {
  timezone?: string;
  days?: string[];
  typicalWorkingWindow?: { startsAt?: string; endsAt?: string };
  exceptions?: AvailabilityException[];
};

/** A freelancer as the roster query returns them */
export type RosterRow = {
  id: string;
  first_name: string;
  last_name: string;
  location: string | null;
  beats: string[] | null;
  beat_tags: string[] | null;
  work_mediums: string[] | null;
  availability: RosterAvailability | null;
  /** the person's own "free right now" flag, which beats the weekly pattern */
  available_now?: boolean | null;
  /** when that flag stops counting; empty when it has no timer */
  available_until?: string | Date | null;
};

/** Monday-first, matching the week strip and `availability.days` */
const WEEK: Weekday[] = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

const SHORT_DAY: Record<string, number> = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };

const str = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
const list = (value: unknown) => (Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []);

/** Minutes since midnight for "09:00"; null when the string is not a time */
const minutesOf = (value: string | undefined): number | null => {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(str(value));
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
};

/** Keeps the row honest: a malformed blob is treated as "no availability" */
export function parseAvailability(raw: RosterAvailability | null): RosterAvailability | null {
  if (!raw || typeof raw !== 'object') return null;

  const days = list(raw.days).filter((day): day is Weekday => WEEK.includes(day as Weekday));
  const startsAt = minutesOf(raw.typicalWorkingWindow?.startsAt);
  const endsAt = minutesOf(raw.typicalWorkingWindow?.endsAt);

  if (days.length === 0 || startsAt === null || endsAt === null || endsAt <= startsAt) return null;

  return {
    timezone: str(raw.timezone) || undefined,
    days,
    typicalWorkingWindow: raw.typicalWorkingWindow,
    exceptions: sanitizeExceptions(raw.exceptions),
  };
}

/** The weekday and clock time where the freelancer is, not where the server is */
function localTime(now: Date, timeZone: string | undefined): { weekday: number; minutes: number } {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timeZone || 'UTC',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now);

    const value = (type: string) => parts.find((part) => part.type === type)?.value ?? '';

    return {
      weekday: SHORT_DAY[value('weekday')] ?? 0,
      minutes: (Number(value('hour')) % 24) * 60 + Number(value('minute')),
    };
  } catch {
    // an unusable time zone falls back to the server clock rather than hiding the person
    return { weekday: (now.getDay() + 6) % 7, minutes: now.getHours() * 60 + now.getMinutes() };
  }
}

/**
 * available = inside today's working window, busy = a working day but outside the window,
 * off = not a working day (or no availability at all).
 */
export function availabilityStatus(availability: RosterAvailability | null, now: Date): AvailabilityStatus {
  if (!availability) return 'off';

  const { weekday, minutes } = localTime(now, availability.timezone);
  const override = exceptionOn(availability, dateKeyIn(now, availability.timezone));
  const working = override ?? (availability.days ?? []).includes(WEEK[weekday]);
  if (!working) return 'off';

  const startsAt = minutesOf(availability.typicalWorkingWindow?.startsAt) ?? 0;
  const endsAt = minutesOf(availability.typicalWorkingWindow?.endsAt) ?? 0;

  return minutes >= startsAt && minutes < endsAt ? 'available' : 'busy';
}

/** Whole-hour blocks for the day strip, which draws 8a–6p */
export function openHours(availability: RosterAvailability | null): HourWindow[] {
  const startsAt = minutesOf(availability?.typicalWorkingWindow?.startsAt);
  const endsAt = minutesOf(availability?.typicalWorkingWindow?.endsAt);

  if (startsAt === null || endsAt === null || endsAt <= startsAt) return [];

  const start = Math.min(23, Math.floor(startsAt / 60));
  const end = Math.max(start + 1, Math.ceil(endsAt / 60));

  return [{ start, end }];
}

/** Seven booleans, Monday first */
export function weekDays(availability: RosterAvailability | null): boolean[] {
  const days = availability?.days ?? [];
  return WEEK.map((day) => days.includes(day));
}

/** The dated override for a day: true / false, or null when the weekly pattern still rules */
export function exceptionOn(availability: RosterAvailability | null, dateKey: string): boolean | null {
  const exception = (availability?.exceptions ?? []).find((entry) => entry.date === dateKey);
  return exception ? exception.available : null;
}

/** The next 30 days, today first: the weekly pattern projected onto real dates */
export function monthDays(availability: RosterAvailability | null, now: Date): boolean[] {
  const days = new Set(availability?.days ?? []);

  return monthDayDates(availability, now).map(
    (date) => exceptionOn(availability, date) ?? days.has(WEEK[dayOfWeek(date)])
  );
}

/** The real dates behind `monthDays`, so the month grid can show which day each box is */
export function monthDayDates(availability: RosterAvailability | null, now: Date): string[] {
  const start = dateKeyIn(now, availability?.timezone);
  return Array.from({ length: 30 }, (_, offset) => addDays(start, offset));
}

/** What the card says under the strips */
export function rosterNote(availability: RosterAvailability | null, status: AvailabilityStatus): string {
  if (!availability) return 'Hasn’t set their availability yet';

  const window = `${str(availability.typicalWorkingWindow?.startsAt)}–${str(availability.typicalWorkingWindow?.endsAt)}`;

  if (status === 'off') return 'Off today';
  if (status === 'busy') return `Outside their working hours (${window})`;

  return `Available ${window} today`;
}

/** The first beat they report on, falling back to the next thing we know about them */
export function specialtyOf(row: RosterRow): string {
  return list(row.beats)[0] ?? list(row.beat_tags)[0] ?? list(row.work_mediums)[0] ?? 'Freelancer';
}

/** Every beat this person covers, for the filter dropdown */
export function beatsOf(row: RosterRow): string[] {
  const beats = [...list(row.beats), ...list(row.beat_tags)];
  return [...new Set(beats)];
}

export function toRosterMember(row: RosterRow, now: Date = new Date()): RosterMember {
  const availability = parseAvailability(row.availability);
  // saying "I'm free right now" outranks whatever the weekly pattern says about this hour
  const freeUntil = row.available_until ? new Date(row.available_until) : null;
  const freeNow = isFreeNow(row.available_now === true, freeUntil, now);
  const status = freeNow ? 'available' : availabilityStatus(availability, now);

  return {
    id: row.id,
    name: `${str(row.first_name)} ${str(row.last_name)}`.trim() || 'Unnamed freelancer',
    specialty: specialtyOf(row),
    beats: beatsOf(row),
    city: str(row.location),
    status,
    openHours: status === 'off' ? [] : openHours(availability),
    note: freeNow
      ? freeUntil
        ? `Free until ${freeUntilLabel(freeUntil, now, availability?.timezone)}`
        : 'Free right now'
      : rosterNote(availability, status),
    weekDays: weekDays(availability),
    monthDays: monthDays(availability, now),
    monthDayDates: monthDayDates(availability, now),
  };
}

/** A row from `roster_contacts`: an editor's save of someone who has not signed up yet */
export type RosterContactRow = {
  id: string;
  email: string;
  invited_at: string | Date;
  notified: boolean;
};

/** An email-only save, drawn like a roster card until that person joins */
export function toContactMember(row: RosterContactRow): RosterMember {
  return {
    id: row.id,
    name: 'Invited freelancer',
    specialty: '',
    beats: [],
    email: row.email,
    pendingEmail: true,
    city: '',
    status: 'off',
    openHours: [],
    note: 'Waiting for them to join StoryMatch',
    weekDays: WEEK.map(() => false),
    monthDays: Array(30).fill(false),
    invitedAt: row.invited_at instanceof Date ? row.invited_at.toISOString() : new Date(row.invited_at).toISOString(),
    notified: row.notified,
    inviteStatus: row.notified ? 'pending' : 'accepted',
  };
}
