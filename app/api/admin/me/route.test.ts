/**
 * @jest-environment node
 */
import { auth } from '@clerk/nextjs/server';
import { isSignedInUserAdmin } from '../../../../lib/auth';
import { db } from '../../../../lib/db';
import { PATCH } from './route';

jest.mock('@clerk/nextjs/server', () => ({ auth: jest.fn() }));
jest.mock('../../../../lib/auth', () => ({ isSignedInUserAdmin: jest.fn() }));
jest.mock('../../../../lib/db', () => ({ db: { query: jest.fn() } }));

const authMock = auth as unknown as jest.Mock;
const adminMock = isSignedInUserAdmin as unknown as jest.Mock;
const queryMock = db.query as jest.Mock;
const consoleMock = jest.spyOn(console, 'error').mockImplementation(() => {});

const patch = (body: unknown) =>
  PATCH(
    new Request('http://localhost/api/admin/me', {
      method: 'PATCH',
      body: typeof body === 'string' ? body : JSON.stringify(body),
    })
  );

beforeEach(() => {
  jest.clearAllMocks();
  authMock.mockResolvedValue({ userId: 'clerk-1' });
  adminMock.mockResolvedValue(true);
  queryMock.mockResolvedValue({ rowCount: 1 });
});

afterAll(() => consoleMock.mockRestore());

describe('PATCH /api/admin/me', () => {
  it('refuses anonymous callers', async () => {
    authMock.mockResolvedValue({ userId: null });

    const response = await patch({ firstName: 'Joe' });

    expect(response.status).toBe(401);
    expect(queryMock).not.toHaveBeenCalled();
  });

  it('refuses people outside the Story Match team', async () => {
    adminMock.mockResolvedValue(false);

    const response = await patch({ firstName: 'Joe' });

    expect(response.status).toBe(403);
    expect(queryMock).not.toHaveBeenCalled();
  });

  it('fails closed when the admin check blows up', async () => {
    adminMock.mockRejectedValue(new Error('clerk down'));

    const response = await patch({ firstName: 'Joe' });

    expect(response.status).toBe(403);
    expect(queryMock).not.toHaveBeenCalled();
    expect(consoleMock).toHaveBeenCalled();
  });

  it('rejects a body that is not JSON', async () => {
    const response = await patch('not json');

    expect(response.status).toBe(400);
    expect(queryMock).not.toHaveBeenCalled();
  });

  it('requires a first name', async () => {
    const response = await patch({ firstName: '   ', lastName: 'Lam' });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'Add your first name.' });
    expect(queryMock).not.toHaveBeenCalled();
  });

  it('saves the trimmed name for the signed-in admin', async () => {
    const response = await patch({ firstName: ' Joseph ', lastName: ' Lam ' });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ name: 'Joseph Lam' });
    expect(queryMock).toHaveBeenCalledWith(expect.stringContaining('UPDATE users'), ['clerk-1', 'Joseph', 'Lam']);
  });

  it('says when there is no users row yet', async () => {
    queryMock.mockResolvedValue({ rowCount: 0 });

    const response = await patch({ firstName: 'Joseph' });

    expect(response.status).toBe(404);
  });

  it('reports a database failure', async () => {
    queryMock.mockRejectedValue(new Error('ECONNREFUSED'));

    const response = await patch({ firstName: 'Joseph' });

    expect(response.status).toBe(500);
    expect(consoleMock).toHaveBeenCalled();
  });
});
