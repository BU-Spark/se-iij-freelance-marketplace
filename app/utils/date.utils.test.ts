import { detectTimezone, formatShortDate, isTimeZone } from './date.utils';

describe('isTimeZone', () => {
  it('accepts an IANA zone', () => {
    expect(isTimeZone('Europe/London')).toBe(true);
    expect(isTimeZone('UTC')).toBe(true);
  });

  it('rejects an unknown zone', () => {
    expect(isTimeZone('Not/AZone')).toBe(false);
    expect(isTimeZone('')).toBe(false);
  });
});

describe('detectTimezone', () => {
  it('returns a usable zone', () => {
    expect(isTimeZone(detectTimezone()) || detectTimezone() === 'UTC').toBe(true);
  });
});

describe('formatShortDate', () => {
  it('formats a local Date as a short month, day and year', () => {
    expect(formatShortDate(new Date(2026, 10, 10))).toBe('Nov 10, 2026');
  });

  it('parses an ISO string', () => {
    expect(formatShortDate('2026-11-10T12:00:00')).toBe('Nov 10, 2026');
  });

  it('returns an empty string for an invalid value', () => {
    expect(formatShortDate('not a date')).toBe('');
    expect(formatShortDate(new Date('nope'))).toBe('');
  });
});
