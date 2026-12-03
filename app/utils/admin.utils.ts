import type { AccountStatus } from '../types/admin.types';
import type { ProfileRole } from '../types/profile.types';

type SearchParams = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.trim() ?? '';

/** What the Accounts tab is narrowed to. The URL is the only place this lives, so it can be shared. */
export type AccountFilters = {
  query: string;
  status: AccountStatus;
  role?: ProfileRole;
};

/** Reads the filters out of the query string; anything unrecognised falls back to the default view */
export function accountFiltersFrom(params: SearchParams): AccountFilters {
  const status = first(params.status);
  const role = first(params.role);

  return {
    query: first(params.q),
    status: status === 'suspended' ? 'suspended' : 'active',
    ...(role === 'editor' || role === 'freelancer' ? { role } : {}),
  };
}

/** The query string for a set of filters; defaults are left out so the plain URL stays clean */
export function accountQueryString(filters: AccountFilters): string {
  const params = new URLSearchParams();
  if (filters.query.trim()) params.set('q', filters.query.trim());
  if (filters.status !== 'active') params.set('status', filters.status);
  if (filters.role) params.set('role', filters.role);

  const query = params.toString();
  return query ? `?${query}` : '';
}
