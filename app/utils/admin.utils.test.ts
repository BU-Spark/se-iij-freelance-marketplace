import { accountFiltersFrom, accountQueryString } from './admin.utils';

describe('accountFiltersFrom', () => {
  it('opens on active accounts when nothing is set', () => {
    expect(accountFiltersFrom({})).toEqual({ query: '', status: 'active' });
  });

  it('reads the search, status and role, and trims the search', () => {
    expect(accountFiltersFrom({ q: '  amara ', status: 'suspended', role: 'editor' })).toEqual({
      query: 'amara',
      status: 'suspended',
      role: 'editor',
    });
  });

  it('ignores values it does not recognise', () => {
    expect(accountFiltersFrom({ status: 'archived', role: 'admin' })).toEqual({ query: '', status: 'active' });
  });
});

describe('accountQueryString', () => {
  it('keeps the default view as a bare URL', () => {
    expect(accountQueryString({ query: '', status: 'active' })).toBe('');
  });

  it('writes only the values that are set', () => {
    expect(accountQueryString({ query: 'amara', status: 'suspended' })).toBe('?q=amara&status=suspended');
    expect(accountQueryString({ query: '', status: 'active', role: 'editor' })).toBe('?role=editor');
  });
});
