/**
 * @jest-environment node
 */
import { saveApplication } from '../../../../../lib/applications';
import { canAnswerAssignment, getAssignment, loadAssignmentViewer } from '../../../../../lib/assignments';
import { getActingSession } from '../../../../../lib/viewAs';
import { PUT } from './route';

jest.mock('../../../../../lib/viewAs', () => ({ getActingSession: jest.fn() }));
jest.mock('../../../../../lib/applications', () => ({ saveApplication: jest.fn(), deleteApplication: jest.fn() }));
jest.mock('../../../../../lib/assignments', () => ({
  canAnswerAssignment: jest.fn(),
  getAssignment: jest.fn(),
  loadAssignmentViewer: jest.fn(),
}));

const sessionMock = getActingSession as jest.Mock;
const getMock = getAssignment as jest.Mock;
const canAnswerMock = canAnswerAssignment as jest.Mock;
const saveMock = saveApplication as jest.Mock;

const assignment = { id: 'a-1', status: 'open', createdByUserId: 'editor-1', compensation: '750', deadline: null };
const body = { note: ' Hello ', samples: ['example.com/a'], rateChoice: 'listed', rate: '' };

const put = (payload: unknown = body) =>
  PUT(new Request('http://localhost', { method: 'PUT', body: JSON.stringify(payload) }), {
    params: Promise.resolve({ id: 'a-1' }),
  });

beforeEach(() => {
  jest.resetAllMocks();
  sessionMock.mockResolvedValue({ actorClerkId: 'clerk-1', viewAs: null });
  (loadAssignmentViewer as jest.Mock).mockResolvedValue({ userId: 'me', roles: ['freelancer'] });
  getMock.mockResolvedValue(assignment);
  canAnswerMock.mockReturnValue(true);
  saveMock.mockResolvedValue({ note: 'Hello' });
});

describe('PUT /api/assignments/[id]/application', () => {
  it('saves the application for the signed-in freelancer', async () => {
    expect((await put()).status).toBe(200);
    expect(saveMock).toHaveBeenCalledWith('a-1', 'me', { note: 'Hello', samples: ['https://example.com/a'], rate: '' });
  });

  it('refuses an incomplete application', async () => {
    expect((await put({ ...body, samples: [] })).status).toBe(400);
    expect(saveMock).not.toHaveBeenCalled();
  });

  it('refuses your own post, closed work, and view-as', async () => {
    getMock.mockResolvedValue({ ...assignment, createdByUserId: 'me' });
    expect((await put()).status).toBe(409);
    canAnswerMock.mockReturnValue(false);
    expect((await put()).status).toBe(409);
    sessionMock.mockResolvedValue({ actorClerkId: 'clerk-1', viewAs: {} });
    expect((await put()).status).toBe(403);
    expect(saveMock).not.toHaveBeenCalled();
  });

  it('lets an invited freelancer apply to invite-only work', async () => {
    getMock.mockResolvedValue({ ...assignment, status: 'invited' });
    canAnswerMock.mockReturnValue(true);

    expect((await put()).status).toBe(200);
    expect(saveMock).toHaveBeenCalledWith('a-1', 'me', { note: 'Hello', samples: ['https://example.com/a'], rate: '' });
  });
});
