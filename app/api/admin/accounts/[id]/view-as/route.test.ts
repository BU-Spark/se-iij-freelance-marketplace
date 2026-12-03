/**
 * @jest-environment node
 */
import { auth } from '@clerk/nextjs/server';
import { getAccount } from '../../../../../../lib/accounts';
import { isSignedInUserAdmin } from '../../../../../../lib/auth';
import { recordViewAsStart } from '../../../../../../lib/viewAsAudit';
import { POST } from './route';
import type { AccountRow } from '../../../../../../lib/accounts';

jest.mock('@clerk/nextjs/server', () => ({ auth: jest.fn() }));
jest.mock('../../../../../../lib/auth', () => ({ isSignedInUserAdmin: jest.fn() }));
jest.mock('../../../../../../lib/accounts', () => ({ getAccount: jest.fn() }));
jest.mock('../../../../../../lib/viewAsAudit', () => ({ recordViewAsStart: jest.fn() }));

const authMock = auth as unknown as jest.Mock;
const adminMock = isSignedInUserAdmin as unknown as jest.Mock;
const getAccountMock = getAccount as unknown as jest.Mock;
const recordMock = recordViewAsStart as jest.Mock;
const consoleMock = jest.spyOn(console, 'error').mockImplementation(() => {});

const account: AccountRow = {
  id: 'user-1',
  clerk_id: 'clerk-2',
  email: 'amara@example.com',
  first_name: 'Amara',
  last_name: 'Okafor',
  roles: ['freelancer'],
  suspended_at: null,
  suspension_reason: null,
  created_at: '2026-09-14T10:00:00.000Z',
};

const post = (id = 'user-1', body?: unknown) =>
  POST(
    new Request(`http://localhost/api/admin/accounts/${id}/view-as`, {
      method: 'POST',
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }),
    { params: Promise.resolve({ id }) }
  );

afterAll(() => consoleMock.mockRestore());

beforeEach(() => {
  jest.clearAllMocks();
  process.env.VIEW_AS_SECRET = 'test-view-as-secret';
  authMock.mockResolvedValue({ userId: 'clerk-1' });
  adminMock.mockResolvedValue(true);
  getAccountMock.mockResolvedValue(account);
  recordMock.mockResolvedValue('audit-1');
});

afterEach(() => {
  delete process.env.VIEW_AS_SECRET;
});

describe('POST /api/admin/accounts/[id]/view-as', () => {
  it('refuses a signed-out caller', async () => {
    authMock.mockResolvedValue({ userId: null });

    expect((await post()).status).toBe(401);
    expect(recordMock).not.toHaveBeenCalled();
  });

  it('refuses anyone outside the Story Match team', async () => {
    adminMock.mockResolvedValue(false);

    expect((await post()).status).toBe(403);
    expect(recordMock).not.toHaveBeenCalled();
  });

  it('refuses when the team check itself fails', async () => {
    adminMock.mockRejectedValue(new Error('clerk down'));

    expect((await post()).status).toBe(403);
    expect(recordMock).not.toHaveBeenCalled();
  });

  it('answers not found for an unknown account', async () => {
    getAccountMock.mockResolvedValue(null);

    expect((await post()).status).toBe(404);
    expect(recordMock).not.toHaveBeenCalled();
  });

  it('answers not found for an account with no marketplace role', async () => {
    getAccountMock.mockResolvedValue({ ...account, roles: [] });

    const response = await post();

    expect(response.status).toBe(400);
    expect(recordMock).not.toHaveBeenCalled();
  });

  it('opens the freelancer workspace and records the viewing', async () => {
    const response = await post();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      redirectTo: '/dashboard/freelancer',
      viewingAs: { name: 'Amara Okafor', role: 'freelancer' },
    });

    expect(recordMock).toHaveBeenCalledWith({
      actorClerkId: 'clerk-1',
      targetUserId: 'user-1',
      targetClerkId: 'clerk-2',
      targetName: 'Amara Okafor',
      role: 'freelancer',
    });

    const cookie = response.headers.get('set-cookie') ?? '';
    expect(cookie).toContain('sm_view_as=');
    expect(cookie).toContain('HttpOnly');
  });

  it('starts an editor who also freelances on the editor desk', async () => {
    getAccountMock.mockResolvedValue({ ...account, roles: ['freelancer', 'editor'] });

    const response = await post();

    expect((await response.json()).redirectTo).toBe('/dashboard');
  });

  it('opens the workspace the admin picked when someone has both roles', async () => {
    getAccountMock.mockResolvedValue({ ...account, roles: ['freelancer', 'editor'] });

    const response = await post('user-1', { role: 'freelancer' });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      redirectTo: '/dashboard/freelancer',
      viewingAs: { name: 'Amara Okafor', role: 'freelancer' },
    });
    expect(recordMock).toHaveBeenCalledWith(expect.objectContaining({ role: 'freelancer' }));
  });

  it('refuses a workspace the account does not have', async () => {
    const response = await post('user-1', { role: 'editor' });

    expect(response.status).toBe(400);
    expect(recordMock).not.toHaveBeenCalled();
  });

  it('refuses a role that is not a workspace', async () => {
    const response = await post('user-1', { role: 'admin' });

    expect(response.status).toBe(400);
    expect(recordMock).not.toHaveBeenCalled();
  });

  it('opens nothing when the audit row cannot be written', async () => {
    recordMock.mockRejectedValue(new Error('db down'));

    const response = await post();

    expect(response.status).toBe(500);
    expect(response.headers.get('set-cookie')).toBeNull();
  });
});
