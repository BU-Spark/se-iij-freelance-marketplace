import { act, renderHook, waitFor } from '@testing-library/react';
import { usePitchChat } from './usePitchChat';

const json = (body: unknown, status = 200) =>
  ({ ok: status >= 200 && status < 300, status, json: async () => body }) as Response;

const fetchMock = jest.fn();

beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

const message = (id: string, senderId: string, body: string) => ({
  id,
  conversationId: 'p1',
  senderId,
  body,
  createdAt: '2030-03-04T15:00:00.000Z',
});

it('loads the thread from the server and turns timestamps into dates', async () => {
  fetchMock.mockResolvedValueOnce(json({ messages: [message('m1', 'e1', 'Welcome aboard')] }));

  const { result } = renderHook(() => usePitchChat('p1'));

  await waitFor(() => expect(result.current.status).toBe('ready'));
  expect(fetchMock).toHaveBeenCalledWith('/api/pitches/p1/messages');
  expect(result.current.messages[0].body).toBe('Welcome aboard');
  expect(result.current.messages[0].createdAt).toBeInstanceOf(Date);
});

it('stays closed while the messages API is not live', async () => {
  fetchMock.mockResolvedValueOnce(json({}, 404));
  const { result } = renderHook(() => usePitchChat('p1'));
  await waitFor(() => expect(result.current.status).toBe('unavailable'));
});

it('reports other load failures as an error', async () => {
  fetchMock.mockResolvedValueOnce(json({}, 500));
  const { result } = renderHook(() => usePitchChat('p1'));
  await waitFor(() => expect(result.current.status).toBe('error'));
});

it('adds a message only once the server has stored it', async () => {
  fetchMock.mockResolvedValueOnce(json({ messages: [] }));
  const { result } = renderHook(() => usePitchChat('p1'));
  await waitFor(() => expect(result.current.status).toBe('ready'));

  fetchMock.mockResolvedValueOnce(json({ message: message('m2', 'u1', 'Can we file by Friday?') }, 201));
  let sent;
  await act(async () => {
    sent = await result.current.send('  Can we file by Friday?  ');
  });

  expect(sent).toBe(true);
  expect(fetchMock).toHaveBeenLastCalledWith(
    '/api/pitches/p1/messages',
    expect.objectContaining({ method: 'POST', body: JSON.stringify({ body: 'Can we file by Friday?' }) })
  );
  expect(result.current.messages.map((m) => m.body)).toEqual(['Can we file by Friday?']);
});

it('keeps the thread as it was and says so when a send fails', async () => {
  fetchMock.mockResolvedValueOnce(json({ messages: [] }));
  const { result } = renderHook(() => usePitchChat('p1'));
  await waitFor(() => expect(result.current.status).toBe('ready'));

  fetchMock.mockResolvedValueOnce(json({}, 500));
  let sent;
  await act(async () => {
    sent = await result.current.send('Hello');
  });

  expect(sent).toBe(false);
  expect(result.current.messages).toEqual([]);
  expect(result.current.sendError).toBe('Your message was not sent. Try again.');
});

it('checks for new replies while the thread is open', async () => {
  jest.useFakeTimers();
  fetchMock.mockResolvedValue(json({ messages: [] }));
  renderHook(() => usePitchChat('p1'));
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));

  await act(async () => {
    jest.advanceTimersByTime(10_000);
  });

  expect(fetchMock).toHaveBeenCalledTimes(2);
  jest.useRealTimers();
});
