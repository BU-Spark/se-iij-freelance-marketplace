import { renderHook, waitFor } from '@testing-library/react';
import { useOrganizations } from './useOrganizations';
import { DEFAULT_ORGS } from '../onboarding/constants';

const fetchMock = jest.fn();

const posted = { id: '9f1d6c3e-2b4a-4c8d-9e7f-1a2b3c4d5e6f', name: 'Harbor Desk', city: 'Boston' };

describe('useOrganizations', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock;
  });

  it('offers nothing until the posted pages are in, so no sample desk flashes first', () => {
    fetchMock.mockReturnValue(new Promise(() => undefined));

    const { result } = renderHook(() => useOrganizations());

    expect(result.current.loading).toBe(true);
    expect(result.current.orgs).toEqual([]);
  });

  it('lists the posted newsrooms before the built-in sample desks', async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ organizations: [posted] }) });

    const { result } = renderHook(() => useOrganizations());

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.orgs[0]).toEqual(posted);
    expect(result.current.orgs).toHaveLength(DEFAULT_ORGS.length + 1);
  });

  it('keeps the sample desks when the list cannot be read', async () => {
    fetchMock.mockRejectedValue(new Error('offline'));

    const { result } = renderHook(() => useOrganizations());

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.orgs).toEqual(DEFAULT_ORGS);
  });

  it('ignores a malformed body', async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ organizations: [{ id: 1, name: null }] }) });

    const { result } = renderHook(() => useOrganizations());

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.orgs).toEqual(DEFAULT_ORGS);
  });
});
