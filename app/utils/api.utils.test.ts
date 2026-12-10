/**
 * @jest-environment node
 */
import { errorMessage, readJson, requestJson, sendJson } from './api.utils';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('readJson', () => {
  it('parses a JSON body', async () => {
    await expect(readJson(json({ error: 'No' }, 400))).resolves.toEqual({ error: 'No' });
  });

  it('returns null for an empty body', async () => {
    await expect(readJson(new Response(null))).resolves.toBeNull();
  });

  it('returns null for a body that is not JSON', async () => {
    await expect(readJson(new Response('<html>oops</html>'))).resolves.toBeNull();
  });
});

describe('errorMessage', () => {
  it('uses the error string from the body', () => {
    expect(errorMessage({ error: 'That beat already exists.' }, 'fallback')).toBe('That beat already exists.');
  });

  it('falls back when the body has no usable message', () => {
    expect(errorMessage(null, 'fallback')).toBe('fallback');
    expect(errorMessage({}, 'fallback')).toBe('fallback');
    expect(errorMessage({ error: '   ' }, 'fallback')).toBe('fallback');
    expect(errorMessage({ error: 42 }, 'fallback')).toBe('fallback');
  });
});

describe('requestJson', () => {
  const fetchMock = jest.fn();
  const mockResponse = (body: unknown, { ok = true, status = 200 } = {}) => ({
    ok,
    status,
    json: async () => body,
  });

  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  it('stringifies the body, sets the content type, and returns the parsed response', async () => {
    fetchMock.mockResolvedValue(mockResponse({ id: 7 }));

    await expect(
      requestJson<{ id: number }>('/api/things', { method: 'POST', body: { name: 'Beat' } })
    ).resolves.toEqual({ ok: true, status: 200, body: { id: 7 } });

    expect(fetchMock).toHaveBeenCalledWith('/api/things', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Beat' }),
    });
  });

  it('sends no body and no content type for a GET', async () => {
    fetchMock.mockResolvedValue(mockResponse([]));

    await expect(requestJson('/api/things')).resolves.toEqual({ ok: true, status: 200, body: [] });

    expect(fetchMock).toHaveBeenCalledWith('/api/things', {
      method: 'GET',
      headers: undefined,
      body: undefined,
    });
  });

  it('preserves caller headers and lets them override the content type', async () => {
    fetchMock.mockResolvedValue(mockResponse({}));

    await requestJson('/api/things', {
      method: 'POST',
      body: {},
      headers: { 'X-Trace': 'abc', 'Content-Type': 'application/merge-patch+json' },
    });

    expect(fetchMock.mock.calls[0][1].headers).toEqual({
      'Content-Type': 'application/merge-patch+json',
      'X-Trace': 'abc',
    });
  });

  it('returns a null body when the response is not JSON', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 502, json: async () => Promise.reject(new Error('bad')) });

    await expect(requestJson('/api/things')).resolves.toEqual({ ok: false, status: 502, body: null });
  });
});

describe('sendJson', () => {
  const fetchMock = jest.fn();
  const mockResponse = (body: unknown, { ok = true, status = 200 } = {}) => ({
    ok,
    status,
    json: async () => body,
  });

  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  it('resolves the parsed body when the request succeeds', async () => {
    fetchMock.mockResolvedValue(mockResponse({ id: 7 }));

    await expect(sendJson<{ id: number }>('/api/things', { method: 'POST', body: {} }, 'fallback')).resolves.toEqual({
      id: 7,
    });
  });

  it("throws the server's error message when the request fails", async () => {
    fetchMock.mockResolvedValue(mockResponse({ error: 'That beat already exists.' }, { ok: false, status: 409 }));

    await expect(sendJson('/api/things', { method: 'POST', body: {} }, 'fallback')).rejects.toThrow(
      'That beat already exists.'
    );
  });

  it('throws the fallback when the error body has no usable message', async () => {
    fetchMock.mockResolvedValue(mockResponse({}, { ok: false, status: 500 }));

    await expect(sendJson('/api/things', { method: 'POST', body: {} }, 'Could not save.')).rejects.toThrow(
      'Could not save.'
    );
  });
});
