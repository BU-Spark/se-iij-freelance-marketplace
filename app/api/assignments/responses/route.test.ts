/**
 * @jest-environment node
 */
import { getActingUserId } from '../../../../lib/viewAs';
import { listAssignmentResponses, loadAssignmentViewer } from '../../../../lib/assignments';
import { GET } from './route';

jest.mock('../../../../lib/viewAs', () => ({ getActingUserId: jest.fn() }));
jest.mock('../../../../lib/assignments', () => ({
  loadAssignmentViewer: jest.fn(),
  listAssignmentResponses: jest.fn(),
}));

const actingMock = getActingUserId as jest.Mock;
const viewerMock = loadAssignmentViewer as jest.Mock;
const listMock = listAssignmentResponses as jest.Mock;

const saved = { 'assignment-1': { kind: 'interested', at: '2026-12-01T09:30:00.000Z' } };

beforeEach(() => {
  jest.resetAllMocks();
  actingMock.mockResolvedValue('clerk-5');
  viewerMock.mockResolvedValue({ userId: 'user-5', roles: ['freelancer'], organizationId: null });
  listMock.mockResolvedValue(saved);
});

describe('GET /api/assignments/responses', () => {
  it('rejects anonymous requests', async () => {
    actingMock.mockResolvedValue(null);

    const response = await GET();

    expect(response.status).toBe(401);
    expect(viewerMock).not.toHaveBeenCalled();
  });

  it('rejects editors', async () => {
    viewerMock.mockResolvedValue({ userId: 'user-1', roles: ['editor'], organizationId: 'org-1' });

    const response = await GET();

    expect(response.status).toBe(403);
    expect(listMock).not.toHaveBeenCalled();
  });

  it('returns the signed-in freelancer answers', async () => {
    const response = await GET();

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ responses: saved });
    expect(listMock).toHaveBeenCalledWith('user-5');
  });

  it('reports a database failure', async () => {
    listMock.mockRejectedValue(new Error('down'));

    const response = await GET();

    expect(response.status).toBe(500);
  });
});
