/**
 * Row values arrive untyped from `pg` and JSON columns, so the narrowing lives here once instead of
 * being re-written, slightly differently, in every module that reads them.
 */

/** A trimmed string, or '' when the value is not a string. */
export const asText = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

/** The string entries of an array, or [] when the value is not one. */
export const asList = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];

/** "First Last", or the fallback when both are blank. */
export const displayName = (first?: string | null, last?: string | null, fallback = ''): string =>
  `${first ?? ''} ${last ?? ''}`.trim() || fallback;
