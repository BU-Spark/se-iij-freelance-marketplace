/**
 * @jest-environment node
 */
import { auth } from '@clerk/nextjs/server';
import { isSignedInUserAdmin } from '../../../../lib/auth';
import { saveHomepageCopy } from '../../../../lib/homepageCopy';
import { HOMEPAGE_COPY } from '../../../../test/fixtures/homepage';
import { PUT } from './route';

jest.mock('@clerk/nextjs/server', () => ({ auth: jest.fn() }));
jest.mock('../../../../lib/auth', () => ({ isSignedInUserAdmin: jest.fn() }));
jest.mock('../../../../lib/homepageCopy', () => ({ saveHomepageCopy: jest.fn() }));

const authMock = auth as unknown as jest.Mock;
const adminMock = isSignedInUserAdmin as unknown as jest.Mock;
const saveMock = saveHomepageCopy as unknown as jest.Mock;
const consoleMock = jest.spyOn(console, 'error').mockImplementation(() => {});

const put = (body: unknown) =>
  PUT(
    new Request('http://localhost/api/admin/homepage', {
      method: 'PUT',
      body: typeof body === 'string' ? body : JSON.stringify(body),
    })
  );

afterAll(() => consoleMock.mockRestore());

beforeEach(() => {
  jest.clearAllMocks();
  authMock.mockResolvedValue({ userId: 'clerk-1' });
  adminMock.mockResolvedValue(true);
  saveMock.mockResolvedValue(HOMEPAGE_COPY);
});

describe('PUT /api/admin/homepage', () => {
  it('refuses anonymous callers', async () => {
    authMock.mockResolvedValue({ userId: null });

    const response = await put(HOMEPAGE_COPY);

    expect(response.status).toBe(401);
    expect(saveMock).not.toHaveBeenCalled();
  });

  it('refuses people outside the Story Match team', async () => {
    adminMock.mockResolvedValue(false);

    const response = await put(HOMEPAGE_COPY);

    expect(response.status).toBe(403);
    expect(saveMock).not.toHaveBeenCalled();
  });

  it('fails closed when the admin check blows up', async () => {
    adminMock.mockRejectedValue(new Error('clerk down'));

    const response = await put(HOMEPAGE_COPY);

    expect(response.status).toBe(403);
    expect(saveMock).not.toHaveBeenCalled();
    expect(consoleMock).toHaveBeenCalled();
  });

  it('rejects a body that is not JSON', async () => {
    const response = await put('not json');

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'The homepage copy is not valid JSON.' });
    expect(saveMock).not.toHaveBeenCalled();
  });

  it('rejects a missing line', async () => {
    const response = await put({ ...HOMEPAGE_COPY, blurb: undefined });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'Add a blurb.' });
    expect(saveMock).not.toHaveBeenCalled();
  });

  it('rejects a blank headline', async () => {
    const response = await put({ ...HOMEPAGE_COPY, headline: '   ' });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'The headline, highlighted line and blurb cannot be blank.' });
    expect(saveMock).not.toHaveBeenCalled();
  });

  it('lets the team hide the eyebrow', async () => {
    const response = await put({ ...HOMEPAGE_COPY, eyebrow: '   ' });

    expect(response.status).toBe(200);
    expect(saveMock).toHaveBeenCalledWith({ ...HOMEPAGE_COPY, eyebrow: '' });
  });

  it('trims the copy before storing it', async () => {
    const response = await put({
      eyebrow: '  The newsroom desk  ',
      headline: '  Stories start  ',
      highlightedLine: '  here  ',
      blurb: '  Pitch an editor.  ',
    });

    expect(response.status).toBe(200);
    expect(saveMock).toHaveBeenCalledWith({
      eyebrow: 'The newsroom desk',
      headline: 'Stories start',
      highlightedLine: 'here',
      blurb: 'Pitch an editor.',
    });
    expect(await response.json()).toEqual({ copy: HOMEPAGE_COPY });
  });

  it('reports a database failure', async () => {
    saveMock.mockRejectedValue(new Error('ECONNREFUSED'));

    const response = await put(HOMEPAGE_COPY);

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: 'Unable to save the homepage copy right now.' });
    expect(consoleMock).toHaveBeenCalled();
  });
});
