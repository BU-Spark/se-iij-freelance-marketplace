/**
 * @jest-environment node
 */
import { getActingSession } from '../../../../../lib/viewAs';
import {
  canAnswerAssignment,
  deleteAssignmentResponse,
  getAssignment,
  loadAssignmentViewer,
  saveAssignmentResponse,
} from '../../../../../lib/assignments';
import type { Assignment } from '../../../../types/assignments.types';
import { DELETE, PUT } from './route';

jest.mock('../../../../../lib/viewAs', () => ({ getActingSession: jest.fn() }));
jest.mock('../../../../../lib/assignments', () => ({
  getAssignment: jest.fn(),
  loadAssignmentViewer: jest.fn(),
  canAnswerAssignment: jest.fn(),
  saveAssignmentResponse: jest.fn(),
  deleteAssignmentResponse: jest.fn(),
}));

const sessionMock = getActingSession as jest.Mock;
const viewerMock = loadAssignmentViewer as jest.Mock;
const getMock = getAssignment as jest.Mock;
const canAnswerMock = canAnswerAssignment as jest.Mock;
const saveMock = saveAssignmentResponse as jest.Mock;
const deleteMock = deleteAssignmentResponse as jest.Mock;

const ASSIGNMENT_ID = '11111111-2222-3333-4444-555555555555';
const freelancer = { userId: 'user-5', roles: ['freelancer'], organizationId: null };

const assignment: Assignment = {
  id: ASSIGNMENT_ID,
  organizationId: 'org-1',
  createdByUserId: 'user-1',
  title: 'Election night',
  description: '',
  category: 'Reporting/Writing',
  slug: 'election-night',
  contact: 'Sam Desk',
  location: 'Remote',
  length: '800 words',
  deadline: null,
  compensation: '750',
  status: 'open',
  createdAt: new Date('2030-01-01'),
  updatedAt: new Date('2030-01-01'),
};

const session = (overrides: Record<string, unknown> = {}) => ({
  actorClerkId: 'clerk-5',
  actingClerkId: 'clerk-5',
  viewAs: null,
  ...overrides,
});

const request = (body: string) =>
  new Request(`http://localhost/api/assignments/${ASSIGNMENT_ID}/response`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body,
  });

const put = (body: unknown) => PUT(request(JSON.stringify(body)), { params: Promise.resolve({ id: ASSIGNMENT_ID }) });

const remove = () =>
  DELETE(new Request(`http://localhost/api/assignments/${ASSIGNMENT_ID}/response`, { method: 'DELETE' }), {
    params: Promise.resolve({ id: ASSIGNMENT_ID }),
  });

beforeEach(() => {
  jest.resetAllMocks();
  sessionMock.mockResolvedValue(session());
  viewerMock.mockResolvedValue(freelancer);
  getMock.mockResolvedValue(assignment);
  canAnswerMock.mockReturnValue(true);
  saveMock.mockResolvedValue({ kind: 'declined', at: '2026-12-01T09:30:00.000Z' });
  deleteMock.mockResolvedValue(true);
});

describe('PUT /api/assignments/[id]/response', () => {
  it('rejects anonymous requests', async () => {
    sessionMock.mockResolvedValue(session({ actorClerkId: null, actingClerkId: null }));

    const response = await put({ kind: 'declined' });

    expect(response.status).toBe(401);
    expect(getMock).not.toHaveBeenCalled();
  });

  it('refuses writes while an admin is viewing as someone else', async () => {
    sessionMock.mockResolvedValue(
      session({ actorClerkId: 'clerk-admin', actingClerkId: 'clerk-5', viewAs: { targetClerkId: 'clerk-5' } })
    );

    const response = await put({ kind: 'declined' });

    expect(response.status).toBe(403);
    expect(viewerMock).not.toHaveBeenCalled();
    expect(getMock).not.toHaveBeenCalled();
  });

  it('rejects editors', async () => {
    viewerMock.mockResolvedValue({ userId: 'user-1', roles: ['editor'], organizationId: 'org-1' });

    const response = await put({ kind: 'declined' });

    expect(response.status).toBe(403);
    expect(getMock).not.toHaveBeenCalled();
  });

  it('rejects a body that is not JSON', async () => {
    const response = await PUT(request('nope'), { params: Promise.resolve({ id: ASSIGNMENT_ID }) });

    expect(response.status).toBe(400);
    expect(getMock).not.toHaveBeenCalled();
  });

  it('rejects an answer that does not match one of the kinds', async () => {
    expect((await put({ kind: 'negotiating', proposal: '   ' })).status).toBe(400);
    expect((await put({ kind: 'interested' })).status).toBe(400);
    expect((await put({ kind: 'maybe' })).status).toBe(400);
    expect(getMock).not.toHaveBeenCalled();
  });

  it('accepts a bare decline, which only hides the invitation', async () => {
    getMock.mockResolvedValue(assignment);
    canAnswerMock.mockReturnValue(true);
    saveMock.mockResolvedValue({ kind: 'declined', at: '2026-01-02T00:00:00.000Z' });

    const response = await put({ kind: 'declined' });

    expect(response.status).toBe(200);
    expect(saveMock).toHaveBeenCalledWith(ASSIGNMENT_ID, 'user-5', { kind: 'declined' });
  });

  it('hides a missing assignment behind a 404', async () => {
    getMock.mockResolvedValue(null);

    const response = await put({ kind: 'declined' });

    expect(response.status).toBe(404);
    expect(saveMock).not.toHaveBeenCalled();
  });

  it('refuses an assignment that is no longer taking answers', async () => {
    canAnswerMock.mockReturnValue(false);

    const response = await put({ kind: 'declined' });

    expect(response.status).toBe(409);
    expect(saveMock).not.toHaveBeenCalled();
  });

  it('saves the answer as the signed-in freelancer', async () => {
    const response = await put({ kind: 'negotiating', proposal: '$1.30/word' });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      response: { kind: 'declined', at: '2026-12-01T09:30:00.000Z' },
    });
    expect(saveMock).toHaveBeenCalledWith(ASSIGNMENT_ID, 'user-5', {
      kind: 'negotiating',
      proposal: '$1.30/word',
    });
  });
});

describe('DELETE /api/assignments/[id]/response', () => {
  it('reports a missing answer with 404', async () => {
    deleteMock.mockResolvedValue(false);

    const response = await remove();

    expect(response.status).toBe(404);
  });

  it('withdraws the signed-in freelancer answer', async () => {
    const response = await remove();

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ withdrawn: true });
    expect(deleteMock).toHaveBeenCalledWith(ASSIGNMENT_ID, 'user-5');
  });

  it('refuses writes while viewing as someone else', async () => {
    sessionMock.mockResolvedValue(session({ actorClerkId: 'clerk-admin', viewAs: { targetClerkId: 'clerk-5' } }));

    const response = await remove();

    expect(response.status).toBe(403);
    expect(deleteMock).not.toHaveBeenCalled();
  });
});
