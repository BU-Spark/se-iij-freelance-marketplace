/**
 * @jest-environment node
 */
import { listApplicants } from '../../../../../lib/applications';
import { canEditAssignment, getAssignment } from '../../../../../lib/assignments';
import { getActingUserId } from '../../../../../lib/viewAs';
import { GET } from './route';

jest.mock('../../../../../lib/viewAs', () => ({ getActingUserId: jest.fn() }));
jest.mock('../../../../../lib/applications', () => ({ listApplicants: jest.fn() }));
jest.mock('../../../../../lib/assignments', () => ({
  canEditAssignment: jest.fn(),
  getAssignment: jest.fn(),
  loadAssignmentViewer: jest.fn(),
}));

const get = () => GET(new Request('http://localhost'), { params: Promise.resolve({ id: 'a-1' }) });

beforeEach(() => {
  jest.resetAllMocks();
  (getActingUserId as jest.Mock).mockResolvedValue('clerk-1');
  (getAssignment as jest.Mock).mockResolvedValue({ id: 'a-1' });
  (listApplicants as jest.Mock).mockResolvedValue([]);
});

describe('GET /api/assignments/[id]/applicants', () => {
  it('answers the editor who posted it', async () => {
    (canEditAssignment as jest.Mock).mockReturnValue(true);
    expect((await get()).status).toBe(200);
  });

  it('hides applicants from everyone else', async () => {
    (canEditAssignment as jest.Mock).mockReturnValue(false);
    expect((await get()).status).toBe(404);
    expect(listApplicants).not.toHaveBeenCalled();
  });
});
