import { asList, asText, displayName } from './value.utils';

describe('asText', () => {
  it('trims strings and blanks everything else', () => {
    expect(asText('  leeds  ')).toBe('leeds');
    expect(asText('')).toBe('');
    expect(asText(null)).toBe('');
    expect(asText(undefined)).toBe('');
    expect(asText(42)).toBe('');
    expect(asText(['Politics'])).toBe('');
  });
});

describe('asList', () => {
  it('keeps the strings and drops everything else', () => {
    expect(asList(['Politics', 'Housing'])).toEqual(['Politics', 'Housing']);
    expect(asList(['Politics', 1, null, { beat: 'Housing' }, 'Local'])).toEqual(['Politics', 'Local']);
  });

  it('is empty when the value is not an array', () => {
    expect(asList(null)).toEqual([]);
    expect(asList(undefined)).toEqual([]);
    expect(asList('Politics')).toEqual([]);
  });
});

describe('displayName', () => {
  it('joins and trims the two halves', () => {
    expect(displayName('Sarah', 'Jenkins')).toBe('Sarah Jenkins');
    expect(displayName(' Sarah', 'Jenkins ')).toBe('Sarah Jenkins');
  });

  it('takes whichever half is present', () => {
    expect(displayName('Sarah', null)).toBe('Sarah');
    expect(displayName(undefined, 'Jenkins')).toBe('Jenkins');
  });

  it('falls back when both halves are blank', () => {
    expect(displayName('', '', 'Unnamed freelancer')).toBe('Unnamed freelancer');
    expect(displayName(null, undefined, 'An editor')).toBe('An editor');
    expect(displayName('', '')).toBe('');
  });
});
