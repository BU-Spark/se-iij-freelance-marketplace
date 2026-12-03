/**
 * @jest-environment node
 */
import { getActingSession, getActingUserId } from '../../../../../lib/viewAs';
import {
  canViewPitch,
  createPitchMessage,
  getPitch,
  listPitchMessages,
  loadPitchViewer,
  type PitchRow,
} from '../../../../../lib/pitches';
import { GET, POST } from './route';

jest.mock('../../../../../lib/viewAs', () => ({
  getActingSession: jest.fn(),
  getActingUserId: jest.fn(),
}));
jest.mock('../../../../../lib/pitches', () => ({
  loadPitchViewer: jest.fn(),
  getPitch: jest.fn(),
  canViewPitch: jest.fn(),
  listPitchMessages: jest.fn(),
  createPitchMessage: jest.fn(),
}));

const actingMock = getActingUserId as jest.Mock;
const sessionMock = getActingSession as jest.Mock;
const viewerMock = loadPitchViewer as jest.Mock;
const pitchMock = getPitch as jest.Mock;
const canViewMock = canViewPitch as jest.Mock;
const listMock = listPitchMessages as jest.Mock;
const createMock = createPitchMessage as jest.Mock;

const PITCH_ID = '11111111-2222-3333-4444-555555555555';
const FREELANCER_ID = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
const EDITOR_ID = '99999999-8888-7777-6666-555555555555';

const viewer = { userId: FREELANCER_ID, roles: ['freelancer'] };
const pitch = {
  id: PITCH_ID,
  freelancer_user_id: FREELANCER_ID,
  target_editor_user_id: EDITOR_ID,
  status: 'accepted',
} as PitchRow;

const message = {
  id: '22222222-3333-4444-5555-666666666666',
  conversationId: PITCH_ID,
  senderId: FREELANCER_ID,
  body: 'Can we file by Friday?',
  createdAt: new Date('2026-12-01T10:15:00.000Z'),
};

const session = (overrides: Record<string, unknown> = {}) => ({
  actorClerkId: 'clerk-5',
  actingClerkId: 'clerk-5',
  viewAs: null,
  ...overrides,
});

const get = () =>
  GET(new Request(`http://localhost/api/pitches/${PITCH_ID}/messages`), {
    params: Promise.resolve({ id: PITCH_ID }),
  });

const post = (body: unknown) =>
  POST(
    new Request(`http://localhost/api/pitches/${PITCH_ID}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ id: PITCH_ID }) }
  );

beforeEach(() => {
  jest.resetAllMocks();
  actingMock.mockResolvedValue('clerk-5');
  sessionMock.mockResolvedValue(session());
  viewerMock.mockResolvedValue(viewer);
  pitchMock.mockResolvedValue(pitch);
  canViewMock.mockReturnValue(true);
  listMock.mockResolvedValue([message]);
  createMock.mockResolvedValue(message);
});

describe('GET /api/pitches/[id]/messages', () => {
  it('rejects anonymous requests', async () => {
    actingMock.mockResolvedValue(null);

    const response = await get();

    expect(response.status).toBe(401);
    expect(pitchMock).not.toHaveBeenCalled();
  });

  it('hides a pitch the caller cannot see', async () => {
    canViewMock.mockReturnValue(false);

    const response = await get();

    expect(response.status).toBe(404);
    expect(listMock).not.toHaveBeenCalled();
  });

  it('closes the thread until the pitch is accepted', async () => {
    pitchMock.mockResolvedValue({ ...pitch, status: 'negotiating' });

    const response = await get();

    expect(response.status).toBe(403);
    expect(listMock).not.toHaveBeenCalled();
  });

  it('returns the thread oldest first', async () => {
    const response = await get();

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      messages: [{ ...message, createdAt: message.createdAt.toISOString() }],
    });
    expect(listMock).toHaveBeenCalledWith(PITCH_ID);
  });
});

describe('POST /api/pitches/[id]/messages', () => {
  it('rejects anonymous requests', async () => {
    sessionMock.mockResolvedValue(session({ actorClerkId: null, actingClerkId: null }));

    const response = await post({ body: 'Hi' });

    expect(response.status).toBe(401);
    expect(pitchMock).not.toHaveBeenCalled();
  });

  it('refuses writes while an admin is viewing as someone else', async () => {
    sessionMock.mockResolvedValue(session({ actorClerkId: 'clerk-admin', viewAs: { targetClerkId: 'clerk-5' } }));

    const response = await post({ body: 'Hi' });

    expect(response.status).toBe(403);
    expect(pitchMock).not.toHaveBeenCalled();
  });

  it('rejects an empty message', async () => {
    const response = await post({ body: '   ' });

    expect(response.status).toBe(400);
    expect(pitchMock).not.toHaveBeenCalled();
  });

  it('hides a pitch the caller cannot see', async () => {
    canViewMock.mockReturnValue(false);

    const response = await post({ body: 'Hi' });

    expect(response.status).toBe(404);
    expect(createMock).not.toHaveBeenCalled();
  });

  it('closes the thread until the pitch is accepted', async () => {
    pitchMock.mockResolvedValue({ ...pitch, status: 'reviewed' });

    const response = await post({ body: 'Hi' });

    expect(response.status).toBe(403);
    expect(createMock).not.toHaveBeenCalled();
  });

  it('stores the message as the signed-in person', async () => {
    const response = await post({ body: '  Can we file by Friday?  ' });

    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toEqual({
      message: { ...message, createdAt: message.createdAt.toISOString() },
    });
    expect(createMock).toHaveBeenCalledWith(PITCH_ID, FREELANCER_ID, 'Can we file by Friday?');
  });
});
