/**
 * @jest-environment node
 */
import { auth } from '@clerk/nextjs/server';
import { getApplication, saveApplicationFeedback, setApplicationStatus } from '../../../../../../lib/applications';
import { getAssignment, loadAssignmentViewer } from '../../../../../../lib/assignments';
import type { Assignment } from '../../../../../types/assignments.types';
import { PATCH } from './route';

jest.mock('@clerk/nextjs/server', () => ({ auth: jest.fn() }));
jest.mock('../../../../../../lib/applications', () => ({
  getApplication: jest.fn(),
  saveApplicationFeedback: jest.fn(),
  setApplicationStatus: jest.fn(),
}));
jest.mock('../../../../../../lib/assignments', () => ({
  ...jest.requireActual('../../../../../../lib/assignments'),
  getAssignment: jest.fn(),
  loadAssignmentViewer: jest.fn(),
}));

const authMock = auth as unknown as jest.Mock;
const getApplicationMock = getApplication as jest.Mock;
const saveFeedbackMock = saveApplicationFeedback as jest.Mock;
const setStatusMock = setApplicationStatus as jest.Mock;
const getAssignmentMock = getAssignment as jest.Mock;
const loadViewerMock = loadAssignmentViewer as jest.Mock;

const FREELANCER = '11111111-1111-4111-8111-111111111111';
const APPLICATION = { note: 'I can report this.', samples: [], rate: '', sentAt: '2026-12-01T00:00:00.000Z' };

const existing: Assignment = {
  id: '22222222-2222-4222-8222-222222222222',
  organizationId: 'org-1',
  createdByUserId: 'user-1',
  title: 'Election night',
  description: '',
  category: 'Reporting/Writing',
  slug: 'election-night-abc123',
  contact: 'Sam Desk',
  location: 'Remote',
  length: '800 words',
  deadline: null,
  compensation: '750',
  status: 'open',
  createdAt: new Date('2030-01-01'),
  updatedAt: new Date('2030-01-01'),
};

const patch = (body: unknown, id = existing.id, freelancerId = FREELANCER) =>
  PATCH(
    new Request(`http://localhost/api/assignments/${id}/applicants/${freelancerId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
    { params: Promise.resolve({ id, freelancerId }) }
  );

beforeEach(() => {
  jest.clearAllMocks();
  authMock.mockResolvedValue({ userId: 'clerk-1' });
  loadViewerMock.mockResolvedValue({ userId: 'user-1', roles: ['editor'], organizationId: 'org-1' });
  getAssignmentMock.mockResolvedValue(existing);
  getApplicationMock.mockResolvedValue(APPLICATION);
  setStatusMock.mockResolvedValue(true);
  saveFeedbackMock.mockResolvedValue(true);
});

describe('PATCH /api/assignments/[id]/applicants/[freelancerId]', () => {
  it('marks an application reviewed', async () => {
    const response = await patch({ status: 'reviewed' });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ id: `${existing.id}:${FREELANCER}`, status: 'reviewed' });
    expect(setStatusMock).toHaveBeenCalledWith(existing.id, FREELANCER, 'reviewed');
  });

  it('stores a decision with its notes and returns the matching status', async () => {
    const feedback = { decision: 'accepted', comments: 'Great fit.', strengths: '', improvements: '' };

    const response = await patch({ feedback });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ id: `${existing.id}:${FREELANCER}`, status: 'accepted' });
    expect(saveFeedbackMock).toHaveBeenCalledWith(existing.id, FREELANCER, feedback);
    expect(setStatusMock).not.toHaveBeenCalled();
  });

  it('only accepts a known status or a real feedback body', async () => {
    expect((await patch({ status: 'hired' })).status).toBe(400);
    expect((await patch({ feedback: { decision: 'accepted' } })).status).toBe(400);
    expect(setStatusMock).not.toHaveBeenCalled();
    expect(saveFeedbackMock).not.toHaveBeenCalled();
  });

  it('rejects a malformed body', async () => {
    expect((await patch('{not json')).status).toBe(400);
    expect((await patch([])).status).toBe(400);
    expect(setStatusMock).not.toHaveBeenCalled();
  });

  it('answers 404 when the application is gone', async () => {
    getApplicationMock.mockResolvedValue(null);

    expect((await patch({ status: 'reviewed' })).status).toBe(404);
    expect(setStatusMock).not.toHaveBeenCalled();
  });

  it('will not touch an assignment from another editor', async () => {
    loadViewerMock.mockResolvedValue({ userId: 'user-2', roles: ['editor'], organizationId: 'org-1' });

    expect((await patch({ status: 'reviewed' })).status).toBe(404);
    expect(setStatusMock).not.toHaveBeenCalled();
  });

  it('rejects a freelancer id that is not a uuid', async () => {
    expect((await patch({ status: 'reviewed' }, existing.id, 'sam')).status).toBe(404);
    expect(getAssignmentMock).not.toHaveBeenCalled();
  });

  it('requires a signed-in editor', async () => {
    authMock.mockResolvedValue({ userId: null });

    expect((await patch({ status: 'reviewed' })).status).toBe(401);
  });
});
