/**
 * @jest-environment node
 */
import { NextRequest } from 'next/server';
import middleware from './middleware';
import { signViewAsCookie, type ViewAsSession } from './lib/viewAsCookie';

// Expose the handler so it can be called directly with a stubbed auth(); admin_1 is the team
jest.mock('@clerk/nextjs/server', () => ({
  ...jest.requireActual('@clerk/nextjs/server'),
  clerkMiddleware: (handler: unknown) => handler,
  clerkClient: jest.fn().mockResolvedValue({
    users: {
      getUser: jest.fn(async (userId: string) => ({
        publicMetadata: userId === 'admin_1' ? { role: 'admin' } : {},
      })),
    },
  }),
}));

type Handler = (auth: () => Promise<{ userId: string | null }>, request: NextRequest) => Promise<Response | undefined>;

type CallOptions = { method?: string; cookie?: string };

const callMiddleware = async (path: string, userId: string | null, options: CallOptions = {}) => {
  const headers = options.cookie ? { cookie: `sm_view_as=${options.cookie}` } : undefined;
  const request = new NextRequest(new URL(path, 'http://localhost'), {
    method: options.method ?? 'GET',
    headers,
  });
  const auth = jest.fn().mockResolvedValue({ userId });
  const response = await (middleware as unknown as Handler)(auth, request);
  return { response, auth };
};

const viewAsCookie = (overrides: Partial<ViewAsSession> = {}) =>
  signViewAsCookie({
    actorClerkId: 'admin_1',
    targetClerkId: 'clerk-2',
    targetUserId: '11111111-1111-1111-1111-111111111111',
    targetName: 'Amara Okafor',
    role: 'freelancer',
    auditId: '22222222-2222-2222-2222-222222222222',
    expiresAt: Date.now() + 60_000,
    ...overrides,
  });

beforeAll(() => {
  process.env.VIEW_AS_SECRET = 'test-view-as-secret';
});

afterAll(() => {
  delete process.env.VIEW_AS_SECRET;
});

describe('middleware protected routes', () => {
  it('sends signed-out visitors to our own login page', async () => {
    const { response, auth } = await callMiddleware('/dashboard', null);

    expect(response?.status).toBe(307);
    expect(response?.headers.get('location')).toBe('http://localhost/login');
    expect(auth).toHaveBeenCalled();
  });

  it('leaves signed-in visitors on the dashboard', async () => {
    const { response } = await callMiddleware('/dashboard', 'user_123');

    expect(response).toBeUndefined();
  });

  it('sends an admin to the admin area', async () => {
    const { response } = await callMiddleware('/dashboard', 'admin_1');

    expect(response?.status).toBe(307);
    expect(response?.headers.get('location')).toBe('http://localhost/admin');
  });
});

describe('middleware while viewing as someone', () => {
  it('lets an admin viewing an account onto the dashboard', async () => {
    const { response } = await callMiddleware('/dashboard', 'admin_1', { cookie: (await viewAsCookie())! });

    expect(response).toBeUndefined();
  });

  it('turns changes off for the account being viewed', async () => {
    const { response } = await callMiddleware('/api/assignments', 'admin_1', {
      method: 'POST',
      cookie: (await viewAsCookie())!,
    });

    expect(response?.status).toBe(403);
    await expect(response?.json()).resolves.toMatchObject({
      error: 'You are viewing as another person, so changes are turned off.',
    });
  });

  it('still serves reads for the account being viewed', async () => {
    const { response } = await callMiddleware('/api/assignments', 'admin_1', { cookie: (await viewAsCookie())! });

    expect(response).toBeUndefined();
  });

  it('leaves the admin APIs alone, since they act for the team', async () => {
    const { response } = await callMiddleware('/api/admin/accounts/user-1', 'admin_1', {
      method: 'PATCH',
      cookie: (await viewAsCookie())!,
    });

    expect(response).toBeUndefined();
  });

  it('clears a view cookie that is not backed by an admin', async () => {
    const cookie = await viewAsCookie({ actorClerkId: 'user_123' });
    const { response } = await callMiddleware('/dashboard', 'user_123', { cookie: cookie! });

    expect(response?.status).toBe(307);
    expect(response?.headers.get('location')).toBe('http://localhost/dashboard');
    expect(response?.headers.get('set-cookie')).toContain('sm_view_as=;');
  });

  it('ignores a cookie signed for a different person', async () => {
    const { response } = await callMiddleware('/api/assignments', 'admin_1', {
      method: 'DELETE',
      cookie: (await viewAsCookie({ actorClerkId: 'user_123' }))!,
    });

    expect(response).toBeUndefined();
  });

  it('keeps the person’s own sign-in settings out of the viewing', async () => {
    const { response } = await callMiddleware('/dashboard/settings/security', 'admin_1', {
      cookie: (await viewAsCookie())!,
    });

    expect(response?.status).toBe(307);
    expect(response?.headers.get('location')).toBe('http://localhost/dashboard/settings');
  });

  it('keeps the pitch composer out of the viewing', async () => {
    const { response } = await callMiddleware('/dashboard/freelancer/make-a-pitch', 'admin_1', {
      cookie: (await viewAsCookie())!,
    });

    expect(response?.status).toBe(307);
    expect(response?.headers.get('location')).toBe('http://localhost/dashboard/freelancer');
  });
});
