/**
 * @jest-environment node
 */
import { errorMessage, readJson } from './api.utils';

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
