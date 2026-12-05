/** The zone used when the browser cannot report one */
export const FALLBACK_TIMEZONE = 'UTC';

/** The browser's timezone, falling back to UTC when Intl is unavailable */
export function detectTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || FALLBACK_TIMEZONE;
  } catch {
    return FALLBACK_TIMEZONE;
  }
}

/** True when Intl accepts the value as an IANA timezone */
export function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/** "Nov 10, 2026" in the reader's local timezone; blank when the value is not a date */
export function formatShortDate(value: Date | string | number): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}
