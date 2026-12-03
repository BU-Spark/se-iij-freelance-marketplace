/**
 * @jest-environment node
 */
import { signViewAsCookie, verifyViewAsCookieValue, type ViewAsSession } from './viewAsCookie';

const SECRET = 'test-view-as-secret';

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

beforeEach(() => {
  process.env.VIEW_AS_SECRET = SECRET;
});

afterEach(() => {
  delete process.env.VIEW_AS_SECRET;
  delete process.env.CLERK_SECRET_KEY;
});

describe('the view-as cookie', () => {
  it('round-trips the session it was signed for', async () => {
    const cookie = await signViewAsCookie(session());
    expect(cookie).not.toBeNull();

    const payload = await verifyViewAsCookieValue(cookie!);

    expect(payload).toMatchObject({
      a: 'clerk-admin',
      t: 'clerk-target',
      r: 'freelancer',
      id: '22222222-2222-2222-2222-222222222222',
    });
  });

  it('refuses a payload whose signature no longer matches', async () => {
    const cookie = (await signViewAsCookie(session()))!;
    const [version, body, signature] = cookie.split('.');
    const forgedBody = Buffer.from(
      JSON.stringify({ ...JSON.parse(Buffer.from(body, 'base64url').toString()), t: 'clerk-someone-else' })
    ).toString('base64url');

    expect(await verifyViewAsCookieValue(`${version}.${forgedBody}.${signature}`)).toBeNull();
  });

  it('refuses an expired viewing', async () => {
    const cookie = await signViewAsCookie(session({ expiresAt: Date.now() - 1 }));

    expect(cookie).not.toBeNull();
    expect(await verifyViewAsCookieValue(cookie!)).toBeNull();
  });

  it('refuses a cookie signed with another secret', async () => {
    const cookie = (await signViewAsCookie(session()))!;
    process.env.VIEW_AS_SECRET = 'rotated-secret';

    expect(await verifyViewAsCookieValue(cookie)).toBeNull();
  });

  it('refuses anything that is not one of our cookies', async () => {
    expect(await verifyViewAsCookieValue('not-a-cookie')).toBeNull();
    expect(await verifyViewAsCookieValue('v1.abc.def.ghi')).toBeNull();
  });

  it('cannot sign when no secret is configured', async () => {
    delete process.env.VIEW_AS_SECRET;
    delete process.env.CLERK_SECRET_KEY;

    expect(await signViewAsCookie(session())).toBeNull();
  });
});
