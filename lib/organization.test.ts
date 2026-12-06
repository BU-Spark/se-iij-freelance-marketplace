/**
 * @jest-environment node
 */
import { db } from './db';
import { listEditors, listOrganizationTeam } from './organization';

jest.mock('./db', () => ({ db: { query: jest.fn() } }));

const queryMock = db.query as jest.Mock;

describe('listOrganizationTeam', () => {
  beforeEach(() => {
    queryMock.mockReset();
  });

  it('turns editor rows into the people on the organization', async () => {
    queryMock.mockResolvedValue({
      rows: [
        {
          id: 'user-1',
          first_name: 'Joey',
          last_name: 'Lam',
          job_title: 'News editor',
          location: 'Boston',
          desks: ['Politics', 'Climate'],
        },
        { id: 'user-2', first_name: 'Sam', last_name: '', job_title: 'Desk editor', location: null, desks: null },
      ],
    });

    const team = await listOrganizationTeam('meridian');

    expect(queryMock).toHaveBeenCalledWith(expect.stringContaining('e.organization_id = $1'), ['meridian']);
    expect(team).toEqual([
      { id: 'user-1', name: 'Joey Lam', jobTitle: 'News editor', location: 'Boston', desks: ['Politics', 'Climate'] },
      { id: 'user-2', name: 'Sam', jobTitle: 'Desk editor', location: null, desks: [] },
    ]);
  });

  it('gives a nameless row something to show', async () => {
    queryMock.mockResolvedValue({
      rows: [{ id: 'user-3', first_name: '', last_name: '', job_title: 'Editor', location: null, desks: [] }],
    });

    expect((await listOrganizationTeam('signal'))[0].name).toBe('Unnamed editor');
  });
});

describe('listEditors', () => {
  beforeEach(() => {
    queryMock.mockReset();
  });

  const row = {
    id: 'user-1',
    first_name: 'Joey',
    last_name: 'Lam',
    email: 'joey@example.com',
    job_title: 'News editor',
    location: null,
    desks: ['Politics'],
    organization_id: null,
    organization_name: null,
    organization_city: null,
  };

  it('only reads active editors', async () => {
    queryMock.mockResolvedValue({ rows: [] });

    await listEditors();

    const sql = queryMock.mock.calls[0][0] as string;
    expect(sql).toContain("'editor' = ANY(u.roles)");
    expect(sql).toContain('u.suspended_at IS NULL');
  });

  it('names a posted newsroom from the organizations table', async () => {
    queryMock.mockResolvedValue({
      rows: [
        { ...row, organization_id: 'org-uuid', organization_name: 'Harbor Desk', organization_city: 'Portland, ME' },
      ],
    });

    expect(await listEditors()).toEqual([
      {
        id: 'user-1',
        name: 'Joey Lam',
        jobTitle: 'News editor',
        email: 'joey@example.com',
        location: null,
        desks: ['Politics'],
        organizationName: 'Harbor Desk',
        organizationCity: 'Portland, ME',
      },
    ]);
  });

  it('names a built-in onboarding newsroom, and leaves an unknown id unnamed', async () => {
    queryMock.mockResolvedValue({
      rows: [
        { ...row, organization_id: 'meridian' },
        { ...row, id: 'user-2', organization_id: 'gone' },
      ],
    });

    const [builtIn, unknown] = await listEditors();

    expect(builtIn).toMatchObject({ organizationName: 'The Meridian Post', organizationCity: 'New York, NY' });
    expect(unknown).toMatchObject({ organizationName: null, organizationCity: null });
  });
});
