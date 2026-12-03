/**
 * @jest-environment node
 */
import { auth } from '@clerk/nextjs/server';
import { loadProfileRoles } from '../../../../lib/profile';
import { addRosterContact } from '../../../../lib/roster';
import { POST } from './route';

jest.mock('@clerk/nextjs/server', () => ({ auth: jest.fn() }));
jest.mock('../../../../lib/profile', () => ({ loadProfileRoles: jest.fn() }));
jest.mock('../../../../lib/roster', () => ({ addRosterContact: jest.fn() }));

const authMock = auth as unknown as jest.Mock;
const rolesMock = loadProfileRoles as unknown as jest.Mock;
const addMock = addRosterContact as unknown as jest.Mock;
const consoleMock = jest.spyOn(console, 'error').mockImplementation(() => {});

const post = (body: unknown) =>
  POST(
    new Request('http://localhost/api/roster/contacts', {
      method: 'POST',
      body: typeof body === 'string' ? body : JSON.stringify(body),
    })
  );

afterAll(() => consoleMock.mockRestore());

beforeEach(() => {
  jest.clearAllMocks();
  authMock.mockResolvedValue({ userId: 'clerk-1' });
  rolesMock.mockResolvedValue(['editor']);
  addMock.mockResolvedValue({
    kind: 'contact',
    contact: { id: 'contact-1', email: 'jo@newsroom.example', invitedAt: '2026-11-20T10:00:00.000Z', notified: false },
  });
});

describe('POST /api/roster/contacts', () => {
  it('refuses anonymous callers', async () => {
    authMock.mockResolvedValue({ userId: null });

    const response = await post({ email: 'jo@newsroom.example' });

    expect(response.status).toBe(401);
    expect(addMock).not.toHaveBeenCalled();
  });

  it('refuses freelancers and anyone without the editor role', async () => {
    rolesMock.mockResolvedValue(['freelancer']);

    const response = await post({ email: 'jo@newsroom.example' });

    expect(response.status).toBe(403);
    expect(addMock).not.toHaveBeenCalled();
  });

  it('does not guess when the roles cannot be read', async () => {
    rolesMock.mockRejectedValue(new Error('db down'));

    const response = await post({ email: 'jo@newsroom.example' });

    expect(response.status).toBe(500);
    expect(addMock).not.toHaveBeenCalled();
  });

  it('needs a valid email address', async () => {
    expect((await post({})).status).toBe(400);
    expect((await post({ email: '' })).status).toBe(400);
    expect((await post({ email: 'not-an-email' })).status).toBe(400);
    expect((await post({ email: 42 })).status).toBe(400);
    expect((await post('not json')).status).toBe(400);

    expect(addMock).not.toHaveBeenCalled();
  });

  it('saves the email with the optional notification choice', async () => {
    const response = await post({ email: '  Jo@Newsroom.example ', notify: true });

    expect(response.status).toBe(200);
    expect(addMock).toHaveBeenCalledWith('clerk-1', '  Jo@Newsroom.example ', true);
    expect(await response.json()).toEqual({
      contact: {
        id: 'contact-1',
        email: 'jo@newsroom.example',
        invitedAt: '2026-11-20T10:00:00.000Z',
        notified: false,
      },
    });
  });

  it('saves an address that already belongs to a freelancer as a roster member', async () => {
    addMock.mockResolvedValue({
      kind: 'member',
      saved: { freelancerId: 'user-2', invitedAt: '2026-11-11T09:00:00.000Z', status: 'accepted', notified: false },
    });

    const response = await post({ email: 'jo@newsroom.example' });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      member: { freelancerId: 'user-2', invitedAt: '2026-11-11T09:00:00.000Z', status: 'accepted', notified: false },
    });
  });

  it('says so when that freelancer was already on the roster', async () => {
    addMock.mockResolvedValue({ kind: 'member', saved: undefined });

    const response = await post({ email: 'jo@newsroom.example' });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ member: null });
  });

  it('refuses the editor’s own email', async () => {
    addMock.mockResolvedValue({ kind: 'self' });

    const response = await post({ email: 'me@newsroom.example' });

    expect(response.status).toBe(400);
    expect((await response.json()).error).toMatch(/own email/i);
  });

  it('asks people to finish onboarding when there is no roster owner yet', async () => {
    addMock.mockResolvedValue(null);

    const response = await post({ email: 'jo@newsroom.example' });

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: 'onboarding_required' });
  });

  it('reports a failure instead of pretending the invite landed', async () => {
    addMock.mockRejectedValue(new Error('db down'));

    const response = await post({ email: 'jo@newsroom.example' });

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: 'Unable to add to your roster right now.' });
  });
});
