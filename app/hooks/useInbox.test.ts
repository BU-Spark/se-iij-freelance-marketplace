import { act, renderHook, waitFor } from '@testing-library/react';
import { useInbox } from './useInbox';

jest.mock('next/navigation', () => ({ usePathname: () => '/dashboard' }));

const PITCH = {
  id: 'p-1',
  slug: 'shadow-budget',
  status: 'new',
  freelancer: { id: 'f-1', name: 'Maria Lopez' },
  submittedAt: '2026-11-20T10:00:00.000Z',
};

const INVITES = {
  savedBy: [{ editorId: 'e-1', editorName: 'Sam Okafor', invitedAt: '2026-11-19', answered: false }],
};

const fetchMock = jest.fn();

describe('useInbox', () => {
  beforeEach(() => {
    window.localStorage.clear();
    fetchMock.mockReset().mockImplementation(async (url: string) => ({
      ok: true,
      json: async () => ({ items: url === '/api/pitches' ? [PITCH] : [] }),
    }));
    global.fetch = fetchMock;
  });

  it('lists roster invites on the freelancer side without fetching anything', async () => {
    const { result } = renderHook(() => useInbox('freelancer', 'u-1', INVITES));

    expect(result.current.items).toEqual([expect.objectContaining({ title: 'Sam Okafor saved you to their roster' })]);
    expect(result.current.loading).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('lists only received pitches on the editor side', async () => {
    const { result } = renderHook(() => useInbox('editor', 'u-1', INVITES));

    await waitFor(() => expect(result.current.unreadCount).toBe(1));
    expect(result.current.items).toEqual([
      expect.objectContaining({ title: 'Maria Lopez sent you a pitch: “Shadow budget”' }),
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith('/api/pitches', { cache: 'no-store' });
  });

  it('checks again as soon as it is asked to', async () => {
    fetchMock.mockImplementation(async () => ({ ok: true, json: async () => ({ items: [] }) }));
    const { result } = renderHook(() => useInbox('editor', 'u-1'));
    await waitFor(() => expect(result.current.loading).toBe(false));

    fetchMock.mockImplementation(async () => ({ ok: true, json: async () => ({ items: [PITCH] }) }));
    act(() => result.current.refresh());

    await waitFor(() => expect(result.current.items).toHaveLength(1));
  });

  it('remembers what was read for this account', async () => {
    const first = renderHook(() => useInbox('freelancer', 'u-1', INVITES));
    await waitFor(() => expect(first.result.current.unreadCount).toBe(1));

    act(() => first.result.current.markRead([first.result.current.items[0].key]));
    expect(first.result.current.unreadCount).toBe(0);
    first.unmount();

    const again = renderHook(() => useInbox('freelancer', 'u-1', INVITES));
    expect(again.result.current.items).toHaveLength(1);
    expect(again.result.current.unreadCount).toBe(0);

    const someoneElse = renderHook(() => useInbox('freelancer', 'u-2', INVITES));
    await waitFor(() => expect(someoneElse.result.current.unreadCount).toBe(1));
  });

  it('counts nothing as unread until the account is known', () => {
    const { result } = renderHook(() => useInbox('freelancer', '', INVITES));

    expect(result.current.items).toHaveLength(1);
    expect(result.current.unreadCount).toBe(0);
  });

  it('stays quiet when the pitches cannot be loaded', async () => {
    fetchMock.mockRejectedValue(new Error('offline'));
    const { result } = renderHook(() => useInbox('editor', 'u-1'));

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(result.current.items).toEqual([]);
  });
});
