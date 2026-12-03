/**
 * @jest-environment node
 */
import { auth } from '@clerk/nextjs/server';
import { cookies } from 'next/headers';
import { getActingSession, getActingUserId } from './viewAs';
import { signViewAsCookie, type ViewAsSession } from './viewAsCookie';

jest.mock('@clerk/nextjs/server', () => ({ auth: jest.fn() }));
jest.mock('next/headers', () => ({ cookies: jest.fn() }));

const authMock = auth as unknown as jest.Mock;
const cookiesMock = cookies as unknown as jest.Mock;

const session = (overrides: Partial<ViewAsSession> = {}): ViewAsSession => ({
  actorClerkId: 'clerk-admin',
  targetClerkId: 'clerk-target',
  targetUserId: '11111111-1111-1111-1111-111111111111',
  targetName: 'Amara Okafor',
  role: 'freelancer',
  auditId: '22222222-2222-2222-2222-222222222222',
  expiresAt: Date.now() + 60_000,
  ...overrides,
});

const withCookie = (value?: string) =>
  cookiesMock.mockResolvedValue({ get: (name: string) => (value && name === 'sm_view_as' ? { value } : undefined) });

beforeEach(() => {
  jest.clearAllMocks();
  process.env.VIEW_AS_SECRET = 'test-view-as-secret';
  authMock.mockResolvedValue({ userId: 'clerk-admin' });
  withCookie();
});

afterEach(() => {
  delete process.env.VIEW_AS_SECRET;
});

describe('resolving the acting user', () => {
  it('answers as the signed-in person when there is no cookie', async () => {
    expect(await getActingSession()).toEqual({
      actorClerkId: 'clerk-admin',
      actingClerkId: 'clerk-admin',
      viewAs: null,
    });
  });

  it('answers as the viewed person for a valid cookie', async () => {
    withCookie((await signViewAsCookie(session()))!);

    const acting = await getActingSession();

    expect(acting.actingClerkId).toBe('clerk-target');
    expect(acting.viewAs?.targetName).toBe('Amara Okafor');
  });

  it('ignores a cookie that was signed for a different admin', async () => {
    withCookie((await signViewAsCookie(session()))!);
    authMock.mockResolvedValue({ userId: 'clerk-someone-else' });

    expect(await getActingUserId()).toBe('clerk-someone-else');
  });

  it('ignores a tampered cookie', async () => {
    const cookie = (await signViewAsCookie(session()))!;
    withCookie(`${cookie.slice(0, -2)}xx`);

    expect(await getActingUserId()).toBe('clerk-admin');
  });

  it('has no acting user when nobody is signed in', async () => {
    authMock.mockResolvedValue({ userId: null });
    withCookie((await signViewAsCookie(session()))!);

    expect(await getActingUserId()).toBeNull();
  });
});
