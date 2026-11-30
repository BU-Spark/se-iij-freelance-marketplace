/**
 * @jest-environment node
 */
import { auth } from '@clerk/nextjs/server';
import { setAppealStatus } from '../../../../../lib/appeals';
import { isSignedInUserAdmin } from '../../../../../lib/auth';
import { PATCH } from './route';

jest.mock('@clerk/nextjs/server', () => ({ auth: jest.fn() }));
jest.mock('../../../../../lib/auth', () => ({ isSignedInUserAdmin: jest.fn() }));
jest.mock('../../../../../lib/appeals', () => ({ setAppealStatus: jest.fn() }));

const authMock = auth as unknown as jest.Mock;
const adminMock = isSignedInUserAdmin as unknown as jest.Mock;
const settleMock = setAppealStatus as unknown as jest.Mock;
const consoleMock = jest.spyOn(console, 'error').mockImplementation(() => {});

const APPEAL_ID = '11111111-1111-4111-8111-111111111111';

const patch = (body: unknown, id = APPEAL_ID) =>
  PATCH(
    new Request(`http://localhost/api/admin/appeals/${id}`, {
      method: 'PATCH',
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
    { params: Promise.resolve({ id }) }
  );

afterAll(() => consoleMock.mockRestore());

beforeEach(() => {
  jest.clearAllMocks();
  authMock.mockResolvedValue({ userId: 'clerk-1' });
  adminMock.mockResolvedValue(true);
  settleMock.mockResolvedValue(true);
});

describe('PATCH /api/admin/appeals/[id]', () => {
  it('refuses anonymous callers', async () => {
    authMock.mockResolvedValue({ userId: null });

    const response = await patch({ status: 'dismissed' });

    expect(response.status).toBe(401);
    expect(settleMock).not.toHaveBeenCalled();
  });

  it('refuses people outside the Story Match team', async () => {
    adminMock.mockResolvedValue(false);

    const response = await patch({ status: 'dismissed' });

    expect(response.status).toBe(403);
    expect(settleMock).not.toHaveBeenCalled();
  });

  it('fails closed when the admin check blows up', async () => {
    adminMock.mockRejectedValue(new Error('clerk down'));

    const response = await patch({ status: 'dismissed' });

    expect(response.status).toBe(403);
    expect(settleMock).not.toHaveBeenCalled();
  });

  it('only accepts settling decisions, so a settled appeal cannot be reopened here', async () => {
    expect((await patch({ status: 'open' })).status).toBe(400);
    expect((await patch({ status: 'archived' })).status).toBe(400);
    expect((await patch('not json')).status).toBe(400);
    expect(settleMock).not.toHaveBeenCalled();
  });

  it('answers 404 when the appeal is gone or already settled', async () => {
    settleMock.mockResolvedValue(false);

    const response = await patch({ status: 'dismissed' });

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: 'Appeal not found, or it is already settled.' });
  });

  it('settles the appeal', async () => {
    const response = await patch({ status: 'dismissed' });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ settled: true });
    expect(settleMock).toHaveBeenCalledWith(APPEAL_ID, 'dismissed');
  });

  it('reports a failure when the appeal cannot be saved', async () => {
    settleMock.mockRejectedValue(new Error('db down'));

    const response = await patch({ status: 'dismissed' });

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: 'Unable to settle this appeal right now.' });
  });
});
