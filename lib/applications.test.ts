/**
 * @jest-environment node
 */
import { db } from './db';
import { listApplicantUpdates } from './applications';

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
    queryMock.mockResolvedValueOnce({ rows: [row('interested', '2026-12-02')] });

    expect((await listApplicantUpdates(EDITOR)).map((item) => item.kind)).toEqual(['interested', 'applied']);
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
    queryMock.mockResolvedValueOnce({ rows: [row('interested', '2026-12-02')] });

    expect(await listApplicantUpdates(EDITOR)).toHaveLength(1);
  });
});
