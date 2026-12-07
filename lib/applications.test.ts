/**
 * @jest-environment node
 */
import { db } from './db';
import {
  listApplicantUpdates,
  listApplicationReviews,
  listApplicationsBy,
  saveApplicationFeedback,
  setApplicationStatus,
} from './applications';

jest.mock('./db', () => ({ db: { query: jest.fn() } }));

const queryMock = db.query as jest.Mock;
const EDITOR = '11111111-2222-3333-4444-555555555555';
const row = (kind: string, at: string) => ({
  assignment_id: 'a-1',
  title: 'City hall',
  freelancer_user_id: 'f-1',
  name: 'Sam',
  kind,
  at: new Date(at),
});

describe('listApplicantUpdates', () => {
  beforeEach(() => jest.resetAllMocks());

  it('merges applications with answers, newest first', async () => {
    queryMock.mockResolvedValueOnce({ rows: [row('applied', '2026-12-01')] });
    queryMock.mockResolvedValueOnce({ rows: [row('negotiating', '2026-12-02')] });

    expect((await listApplicantUpdates(EDITOR)).map((item) => item.kind)).toEqual(['negotiating', 'applied']);
  });

  it('includes declines, so the editor hears about them', async () => {
    queryMock.mockResolvedValueOnce({ rows: [] });
    queryMock.mockResolvedValueOnce({ rows: [row('declined', '2026-12-02')] });

    expect((await listApplicantUpdates(EDITOR)).map((item) => item.kind)).toEqual(['declined']);
    expect(queryMock.mock.calls[1][0]).not.toContain("<> 'declined'");
  });

  it('still lists answers before the applications table exists', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    queryMock.mockRejectedValueOnce({ code: '42P01' });
    queryMock.mockResolvedValueOnce({ rows: [row('negotiating', '2026-12-02')] });

    expect(await listApplicantUpdates(EDITOR)).toHaveLength(1);
  });
});

describe('listApplicationsBy', () => {
  beforeEach(() => jest.resetAllMocks());

  it("keys the freelancer's applications by assignment", async () => {
    queryMock.mockResolvedValueOnce({
      rows: [
        { assignment_id: 'a-1', note: 'Hi', samples: null, rate: '', updated_at: new Date('2026-12-01T00:00:00Z') },
      ],
    });

    expect(await listApplicationsBy(EDITOR)).toEqual({
      'a-1': { note: 'Hi', samples: [], rate: '', sentAt: '2026-12-01T00:00:00.000Z' },
    });
    expect(queryMock.mock.calls[0][1]).toEqual([EDITOR]);
  });

  it('asks nothing for an id that is not a user id', async () => {
    expect(await listApplicationsBy('not-an-id')).toEqual({});
    expect(queryMock).not.toHaveBeenCalled();
  });
});

const ASSIGNMENT = '22222222-3333-4444-8555-666666666666';
const FREELANCER = '77777777-8888-4999-8aaa-bbbbbbbbbbbb';

const reviewRow = {
  assignment_id: ASSIGNMENT,
  title: 'Election night live blog',
  category: 'Reporting/Writing',
  location: 'Remote',
  compensation: '750',
  deadline: null,
  freelancer_user_id: FREELANCER,
  name: 'Sam Rivera',
  note: 'I covered the last three cycles.',
  samples: ['https://example.com/elections'],
  rate: '$1 / word',
  status: 'new',
  feedback: null,
  updated_at: new Date('2026-12-01T00:00:00Z'),
};

describe('application reviews', () => {
  beforeEach(() => jest.resetAllMocks());

  it("lists applications to the editor's assignments with their review state", async () => {
    queryMock.mockResolvedValueOnce({ rows: [reviewRow] });

    expect(await listApplicationReviews(EDITOR)).toEqual([
      {
        id: `${ASSIGNMENT}:${FREELANCER}`,
        assignmentId: ASSIGNMENT,
        assignmentTitle: 'Election night live blog',
        category: 'Reporting/Writing',
        location: 'Remote',
        compensation: '750',
        deadline: null,
        freelancerId: FREELANCER,
        name: 'Sam Rivera',
        note: 'I covered the last three cycles.',
        samples: ['https://example.com/elections'],
        rate: '$1 / word',
        status: 'new',
        feedback: null,
        submittedAt: new Date('2026-12-01T00:00:00Z'),
      },
    ]);
    expect(queryMock.mock.calls[0][1]).toEqual([EDITOR]);
  });

  it('asks nothing for an id that is not a user id', async () => {
    expect(await listApplicationReviews('not-an-id')).toEqual([]);
    expect(queryMock).not.toHaveBeenCalled();
  });

  it('moves an application to reviewed', async () => {
    queryMock.mockResolvedValueOnce({ rowCount: 1 });

    expect(await setApplicationStatus(ASSIGNMENT, FREELANCER, 'reviewed')).toBe(true);
    expect(queryMock.mock.calls[0][1]).toEqual([ASSIGNMENT, FREELANCER, 'reviewed']);
  });

  it('stores a decision and the status it carries', async () => {
    queryMock.mockResolvedValueOnce({ rowCount: 1 });

    const feedback = { decision: 'accepted', comments: 'Great fit.', strengths: '', improvements: '' } as const;
    expect(await saveApplicationFeedback(ASSIGNMENT, FREELANCER, feedback)).toBe(true);
    expect(queryMock.mock.calls[0][1]).toEqual([ASSIGNMENT, FREELANCER, JSON.stringify(feedback), 'accepted']);
  });

  it('reports when the application is gone', async () => {
    queryMock.mockResolvedValueOnce({ rowCount: 0 });

    expect(await setApplicationStatus(ASSIGNMENT, FREELANCER, 'reviewed')).toBe(false);
  });
});
