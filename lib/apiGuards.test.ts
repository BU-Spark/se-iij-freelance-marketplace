/**
 * @jest-environment node
 */
import { readJsonBody } from './apiGuards';

const post = (body: string) => new Request('http://localhost/x', { method: 'POST', body });

describe('readJsonBody', () => {
  it('returns the parsed body', async () => {
    expect(await readJsonBody(post('{"name":"Ada"}'), 'Nope.')).toEqual({ ok: true, body: { name: 'Ada' } });
  });

  it('answers 400 with the wording the route passed when the body is not JSON', async () => {
    for (const body of ['{oops', '']) {
      const result = await readJsonBody(post(body), 'The payload is not valid JSON.');

      expect(result.ok).toBe(false);
      if (result.ok) return;

      expect(result.response.status).toBe(400);
      expect(await result.response.json()).toEqual({ error: 'The payload is not valid JSON.' });
    }
  });

  it('uses the message verbatim', async () => {
    const result = await readJsonBody(post('<xml/>'), 'Something only this route says.');

    expect(result.ok).toBe(false);
    if (result.ok) return;

    expect(await result.response.json()).toEqual({ error: 'Something only this route says.' });
  });
});
