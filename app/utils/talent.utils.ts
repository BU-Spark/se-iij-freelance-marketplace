import type { TalentCondition, TalentFilterField, TalentFilters } from '../types/talent.types';

export const TALENT_PAGE_SIZE = 60;

/** The fields the filter builder offers, in the order it lists them */
export const TALENT_FILTER_FIELDS: TalentFilterField[] = ['beat', 'medium', 'location'];

/** Each condition is one `f` param: `beat:is:Politics` or `location:is-not:Leeds, UK` */
const CONDITION_PARAM = 'f';

type SearchParams = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.trim() ?? '';

/** Every value of a param; a repeated one arrives as an array */
const all = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value : value === undefined ? [] : [value];

const isField = (value: string): value is TalentFilterField => (TALENT_FILTER_FIELDS as string[]).includes(value);

/** Reads one `field:operator:value` param; only the first two colons split it, so a value may hold more */
export function conditionFromParam(raw: string): TalentCondition | null {
  const fieldEnd = raw.indexOf(':');
  const operatorEnd = raw.indexOf(':', fieldEnd + 1);
  if (fieldEnd < 0 || operatorEnd < 0) return null;

  const field = raw.slice(0, fieldEnd);
  const operator = raw.slice(fieldEnd + 1, operatorEnd);
  const value = raw.slice(operatorEnd + 1).trim();
  if (!isField(field) || !value || (operator !== 'is' && operator !== 'is-not')) return null;

  return { field, operator: operator === 'is-not' ? 'isNot' : 'is', value };
}

/** The `f` param for a condition */
export function conditionParam(condition: TalentCondition): string {
  return `${condition.field}:${condition.operator === 'isNot' ? 'is-not' : 'is'}:${condition.value}`;
}

/**
 * Reads how the search is narrowed. `f` carries the builder's conditions; links made before the
 * builder used one param per field (`beat=Politics`) and still open as a single "is" condition.
 */
export function talentFiltersFrom(params: SearchParams): TalentFilters {
  const raw = all(params[CONDITION_PARAM]);
  const conditions = raw.length
    ? raw.flatMap((entry) => conditionFromParam(entry) ?? [])
    : TALENT_FILTER_FIELDS.flatMap((field) => {
        const value = first(params[field]);
        return value ? [{ field, operator: 'is' as const, value }] : [];
      });

  return {
    q: first(params.q),
    conditions,
    match: first(params.match) === 'any' ? 'any' : 'all',
    availableNow: first(params.available) === '1',
  };
}

export function talentQueryString(filters: TalentFilters): string {
  const params = new URLSearchParams();
  if (filters.q?.trim()) params.set('q', filters.q.trim());
  for (const condition of filters.conditions ?? []) {
    const value = condition.value.trim();
    if (value) params.append(CONDITION_PARAM, conditionParam({ ...condition, value }));
  }
  // "all" is the default, so it is left out and the plain URL stays clean
  if (filters.match === 'any') params.set('match', 'any');
  if (filters.availableNow) params.set('available', '1');
  const query = params.toString();
  return query ? `?${query}` : '';
}
