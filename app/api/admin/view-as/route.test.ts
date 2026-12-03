/**
 * @jest-environment node
 */
import { auth } from '@clerk/nextjs/server';
import { cookies } from 'next/headers';
import { isSignedInUserAdmin } from '../../../../lib/auth';
import { recordViewAsEnd } from '../../../../lib/viewAsAudit';
import { signViewAsCookie, type ViewAsSession } from '../../../../lib/viewAsCookie';
import { DELETE } from './route';

jest.mock('@clerk/nextjs/server', () => ({ auth: jest.fn() }));
jest.mock('next/headers', () => ({ cookies: jest.fn() }));
jest.mock('../../../../lib/auth', () => ({ isSignedInUserAdmin: jest.fn() }));
jest.mock('../../../../lib/viewAsAudit', () => ({ recordViewAsEnd: jest.fn() }));

const authMock = auth as unknown as jest.Mock;
const cookiesMock = cookies as unknown as jest.Mock;
const adminMock = isSignedInUserAdmin as unknown as jest.Mock;
const endMock = recordViewAsEnd as jest.Mock;
const consoleMock = jest.spyOn(console, 'error').mockImplementation(() => {});

const session = (overrides: Partial<ViewAsSession> = {}): ViewAsSession => ({
  actorClerkId: 'clerk-1',
  targetClerkId: 'clerk-2',
  targetUserId: '11111111-1111-1111-1111-111111111111',
  targetName: 'Amara Okafor',
  role: 'freelancer',
  auditId: '22222222-2222-2222-2222-222222222222',
  expiresAt: Date.now() + 60_000,
  ...overrides,
});

const withCookie = (value?: string) =>
  cookiesMock.mockResolvedValue({ get: (name: string) => (value && name === 'sm_view_as' ? { value } : undefined) });

afterAll(() => consoleMock.mockRestore());

beforeEach(() => {
  jest.clearAllMocks();
  process.env.VIEW_AS_SECRET = 'test-view-as-secret';
  authMock.mockResolvedValue({ userId: 'clerk-1' });
  adminMock.mockResolvedValue(true);
  withCookie();
});

afterEach(() => {
  delete process.env.VIEW_AS_SECRET;
});

describe('DELETE /api/admin/view-as', () => {
  it('refuses a signed-out caller', async () => {
    authMock.mockResolvedValue({ userId: null });

    expect((await DELETE()).status).toBe(401);
  });

  it('refuses anyone outside the Story Match team', async () => {
    adminMock.mockResolvedValue(false);

    expect((await DELETE()).status).toBe(403);
    expect(endMock).not.toHaveBeenCalled();
  });

  it('closes the audit row and clears the cookie', async () => {
    withCookie((await signViewAsCookie(session()))!);

    const response = await DELETE();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ redirectTo: '/admin/accounts' });
    expect(endMock).toHaveBeenCalledWith('22222222-2222-2222-2222-222222222222');
    expect(response.headers.get('set-cookie')).toContain('sm_view_as=;');
  });

  it('does not close a viewing that belongs to another admin', async () => {
    withCookie((await signViewAsCookie(session({ actorClerkId: 'clerk-other' })))!);

    const response = await DELETE();

    expect(response.status).toBe(200);
    expect(endMock).not.toHaveBeenCalled();
  });

  it('clears a stale cookie even when it cannot be verified', async () => {
    withCookie('not-a-real-cookie');

    const response = await DELETE();

    expect(response.status).toBe(200);
    expect(endMock).not.toHaveBeenCalled();
    expect(response.headers.get('set-cookie')).toContain('sm_view_as=;');
  });
});
