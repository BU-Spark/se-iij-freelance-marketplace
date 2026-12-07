/**
 * @jest-environment node
 */
import { db } from './db';
import {
  canAnswerAssignment,
  canEditAssignment,
  canViewAssignment,
  countAssignmentsByStatus,
  deleteAssignmentResponse,
  getAssignment,
  listAssignmentResponses,
  listDeskAssignments,
  listFreelancerAssignments,
  listOpenAssignments,
  loadAssignmentViewer,
  saveAssignmentResponse,
  toAssignment,
  toAssignmentResponse,
  type AssignmentViewer,
} from './assignments';
import type { Assignment } from '../app/types/assignments.types';

jest.mock('./db', () => ({ db: { query: jest.fn() } }));

const queryMock = db.query as jest.Mock;

const row = {
  id: 'assignment-1',
  organization_id: 'org-1',
  created_by_user_id: 'user-1',
  title: 'Election night',
  description: 'Live coverage',
  category: 'Reporting/Writing',
  slug: 'election-night',
  contact: 'Sam Desk',
  location: 'Remote',
  length: '800 words',
  deadline: new Date('2099-11-01T23:00:00.000Z'),
  compensation: '750',
  status: 'open',
  invited_user_ids: [] as string[],
  created_at: new Date('2026-10-01T12:00:00.000Z'),
  updated_at: new Date('2026-10-02T12:00:00.000Z'),
};

describe('listOpenAssignments', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('selects only open assignments and maps them to the app model', async () => {
    queryMock.mockResolvedValue({ rows: [row] });

    const assignments = await listOpenAssignments();

    const sql = String(queryMock.mock.calls[0][0]);
    expect(sql).toContain('FROM assignments');
    expect(sql).toContain("WHERE status = 'open'");
    expect(sql).toContain('deadline IS NULL OR deadline >= NOW()');
    expect(assignments).toEqual([
      {
        id: 'assignment-1',
        organizationId: 'org-1',
        createdByUserId: 'user-1',
        title: 'Election night',
        description: 'Live coverage',
        category: 'Reporting/Writing',
        slug: 'election-night',
        contact: 'Sam Desk',
        location: 'Remote',
        length: '800 words',
        deadline: new Date('2099-11-01T23:00:00.000Z'),
        compensation: '750',
        status: 'open',
        invitedUserIds: [],
        createdAt: new Date('2026-10-01T12:00:00.000Z'),
        updatedAt: new Date('2026-10-02T12:00:00.000Z'),
      },
    ]);
  });

  it('keeps a missing deadline as null', async () => {
    queryMock.mockResolvedValue({ rows: [{ ...row, deadline: null }] });

    const [assignment] = await listOpenAssignments();

    expect(assignment.deadline).toBeNull();
  });
});

describe('listOpenAssignments scoping', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    queryMock.mockResolvedValue({ rows: [] });
  });

  it("limits editors to their own organization's assignments", async () => {
    await listOpenAssignments({ userId: 'user-1', roles: ['editor'], organizationId: 'org-1' });

    const [sql, params] = queryMock.mock.calls[0];
    expect(sql).toContain('organization_id = $1');
    expect(params).toEqual(['org-1']);
  });

  it('limits editors with no organization yet to their own posts', async () => {
    await listOpenAssignments({ userId: 'user-1', roles: ['editor'], organizationId: null });

    const [sql, params] = queryMock.mock.calls[0];
    expect(sql).toContain('organization_id IS NULL AND created_by_user_id = $1');
    expect(params).toEqual(['user-1']);
  });

  it('shows freelancers every open assignment', async () => {
    await listOpenAssignments({ userId: 'user-2', roles: ['freelancer'], organizationId: null });

    const [sql, params] = queryMock.mock.calls[0];
    expect(sql).not.toContain('organization_id =');
    expect(params).toBeUndefined();
  });
});

describe('listFreelancerAssignments', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    queryMock.mockResolvedValue({ rows: [] });
  });

  it('adds the invite-only posts this freelancer was invited to', async () => {
    const id = '11111111-1111-4111-8111-111111111111';

    await listFreelancerAssignments(id);

    const [sql, params] = queryMock.mock.calls[0];
    expect(sql).toContain("status = 'open'");
    expect(sql).toContain('assignment_invites');
    expect(params).toEqual([id]);
  });

  it('shows only open posts when nobody is signed in', async () => {
    await listFreelancerAssignments(null);

    const [sql, params] = queryMock.mock.calls[0];
    expect(sql).toContain("status = 'open'");
    expect(sql).not.toContain('freelancer_user_id = $1');
    expect(params).toBeUndefined();
  });
});

describe('listDeskAssignments scoping', () => {
  const editor: AssignmentViewer = { userId: 'user-1', roles: ['editor'], organizationId: 'org-1' };

  beforeEach(() => {
    jest.clearAllMocks();
    queryMock.mockResolvedValue({ rows: [] });
  });

  it('keeps the desk to the posts the editor wrote, not the whole organization', async () => {
    await listDeskAssignments(editor);

    const [sql, params] = queryMock.mock.calls[0];
    expect(sql).toContain('created_by_user_id = $1');
    expect(sql).not.toContain('organization_id =');
    // creator id, then the page size + 1 that tells us whether there is another page
    expect(params).toEqual(['user-1', 21]);
  });

  it('widens to every post the organization made when asked', async () => {
    await listDeskAssignments(editor, { scope: 'organization' });

    const [sql, params] = queryMock.mock.calls[0];
    expect(sql).toContain('organization_id = $1');
    expect(params).toEqual(['org-1', 21]);
  });

  it('falls back to the editor\u2019s own posts when they have no organization', async () => {
    await listDeskAssignments(
      { userId: 'user-1', roles: ['editor'], organizationId: null },
      {
        scope: 'organization',
      }
    );

    expect(String(queryMock.mock.calls[0][0])).toContain('created_by_user_id = $1');
  });

  it('counts by the same scope as the list', async () => {
    await countAssignmentsByStatus(editor, 'organization');
    expect(String(queryMock.mock.calls[0][0])).toContain('organization_id = $1');

    jest.clearAllMocks();
    queryMock.mockResolvedValue({ rows: [] });
    await countAssignmentsByStatus(editor);
    expect(String(queryMock.mock.calls[0][0])).toContain('created_by_user_id = $1');
  });
});

describe('creator name', () => {
  // the fixture omits the assignment columns added later, so fill them in for a complete row
  const complete = {
    ...row,
    status: row.status as Assignment['status'],
    assigned_to_user_id: null,
    created_by_name: null,
    organization_name: null,
  };

  it('carries the name the query resolved', () => {
    expect(toAssignment({ ...complete, created_by_name: 'Joey Lam' }).createdByName).toBe('Joey Lam');
  });

  it('leaves it undefined when the join found nobody', () => {
    expect(toAssignment({ ...complete, created_by_name: null }).createdByName).toBeUndefined();
  });

  it('carries the newsroom name the query resolved', () => {
    expect(toAssignment({ ...complete, organization_name: 'Harbor Desk' }).organizationName).toBe('Harbor Desk');
  });

  it('leaves the newsroom name undefined for a built-in sample desk', () => {
    expect(toAssignment({ ...complete, organization_name: null }).organizationName).toBeUndefined();
  });
});

describe('loadAssignmentViewer', () => {
  beforeEach(() => jest.clearAllMocks());

  it('returns the user id, roles and organization for a Clerk id', async () => {
    queryMock.mockResolvedValue({ rows: [{ id: 'user-1', roles: ['editor'], organization_id: 'org-1' }] });

    await expect(loadAssignmentViewer('clerk-1')).resolves.toEqual({
      userId: 'user-1',
      roles: ['editor'],
      organizationId: 'org-1',
    });
    expect(queryMock.mock.calls[0][1]).toEqual(['clerk-1']);
  });

  it('returns null before onboarding', async () => {
    queryMock.mockResolvedValue({ rows: [] });

    await expect(loadAssignmentViewer('clerk-1')).resolves.toBeNull();
  });
});

describe('getAssignment', () => {
  beforeEach(() => jest.clearAllMocks());

  it('skips the database for ids that are not UUIDs', async () => {
    await expect(getAssignment('not-a-uuid')).resolves.toBeNull();
    expect(queryMock).not.toHaveBeenCalled();
  });

  it('loads one assignment by id', async () => {
    const id = '5f0c6a8e-1b2c-4d3e-8f90-1234567890ab';
    queryMock.mockResolvedValue({ rows: [{ ...row, id }] });

    const assignment = await getAssignment(id);

    expect(assignment?.id).toBe(id);
    expect(queryMock.mock.calls[0][1]).toEqual([id]);
  });
});

describe('deadline closing', () => {
  const now = new Date('2030-01-01T00:00:00.000Z');
  const before = new Date('2029-12-31T23:00:00.000Z');
  const after = new Date('2030-01-02T00:00:00.000Z');
  const at = (status: Assignment['status'], deadline: Date | null) =>
    toAssignment({ ...row, status, deadline } as Parameters<typeof toAssignment>[0], now);

  it('closes an open post once its deadline has passed', () => {
    expect(at('open', before).status).toBe('closed');
  });

  it('closes an invited post whose deadline passed', () => {
    expect(at('invited', before).status).toBe('closed');
  });

  it('keeps work someone took on assigned, even when it is overdue', () => {
    expect(at('assigned', before).status).toBe('assigned');
  });

  it('leaves an open post with a future deadline open', () => {
    expect(at('open', after).status).toBe('open');
  });

  it('never closes a post without a deadline', () => {
    expect(at('open', null).status).toBe('open');
    expect(at('invited', null).status).toBe('invited');
  });
});

describe('countAssignmentsByStatus deadline closing', () => {
  beforeEach(() => jest.clearAllMocks());

  it('counts open posts past their deadline as closed', async () => {
    queryMock.mockResolvedValue({ rows: [{ status: 'closed', total: '2' }] });

    const counts = await countAssignmentsByStatus({
      userId: 'user-1',
      roles: ['editor'],
      organizationId: 'org-1',
    });

    expect(String(queryMock.mock.calls[0][0])).toContain("WHEN status IN ('open', 'invited')");
    expect(counts).toEqual({ open: 0, invited: 0, assigned: 0, closed: 2 });
  });
});

describe('assignment permissions', () => {
  const assignment = toAssignment(row as Parameters<typeof toAssignment>[0]); // org-1, by user-1
  const editor = (overrides: Partial<AssignmentViewer> = {}): AssignmentViewer => ({
    userId: 'user-9',
    roles: ['editor'],
    organizationId: 'org-1',
    ...overrides,
  });

  it('lets the editor who posted it view and edit', () => {
    expect(canViewAssignment(editor({ userId: 'user-1' }), assignment)).toBe(true);
    expect(canEditAssignment(editor({ userId: 'user-1' }), assignment)).toBe(true);
  });

  it('lets a colleague in the same organization read the post but never edit or delete it', () => {
    expect(canViewAssignment(editor(), assignment)).toBe(true);
    expect(canEditAssignment(editor(), assignment)).toBe(false);
  });

  it('hides assignments from editors at other organizations', () => {
    expect(canViewAssignment(editor({ organizationId: 'org-2' }), assignment)).toBe(false);
    expect(canEditAssignment(editor({ organizationId: 'org-2' }), assignment)).toBe(false);
  });

  it('lets an editor who also freelances read, but not edit, another newsroom’s open post', () => {
    const both = editor({ organizationId: 'org-2', roles: ['editor', 'freelancer'] });
    expect(canViewAssignment(both, { ...assignment, status: 'open' })).toBe(true);
    expect(canViewAssignment(both, { ...assignment, status: 'assigned' })).toBe(false);
    expect(canEditAssignment(both, assignment)).toBe(false);
  });

  it('stops an author from editing once they belong to another organization', () => {
    expect(canEditAssignment(editor({ userId: 'user-1', organizationId: 'org-2' }), assignment)).toBe(false);
  });

  it('stops an author without an organization from editing an organization post', () => {
    expect(canEditAssignment(editor({ userId: 'user-1', organizationId: null }), assignment)).toBe(false);
  });

  it('still lets the author edit a post made before they had an organization', () => {
    const orphan = { ...assignment, organizationId: null };
    expect(canEditAssignment(editor({ userId: 'user-1', organizationId: null }), orphan)).toBe(true);
    expect(canEditAssignment(editor({ userId: 'user-9', organizationId: 'org-1' }), orphan)).toBe(false);
  });

  it("does not let two organization-less editors see each other's posts", () => {
    const orphan = { ...assignment, organizationId: null };
    expect(canViewAssignment(editor({ organizationId: null }), orphan)).toBe(false);
  });

  it('lets freelancers view open assignments but never edit', () => {
    const freelancer: AssignmentViewer = { userId: 'user-5', roles: ['freelancer'], organizationId: null };
    expect(canViewAssignment(freelancer, assignment)).toBe(true);
    expect(canViewAssignment(freelancer, { ...assignment, status: 'assigned' })).toBe(false);
    expect(canEditAssignment(freelancer, assignment)).toBe(false);
  });

  it('lets only the invited freelancers see an invite-only post', () => {
    const freelancer: AssignmentViewer = { userId: 'user-5', roles: ['freelancer'], organizationId: null };
    const invited = { ...assignment, status: 'invited' as const, invitedUserIds: ['user-5'] };

    expect(canViewAssignment(freelancer, invited)).toBe(true);
    expect(canViewAssignment({ ...freelancer, userId: 'user-6' }, invited)).toBe(false);
  });
});

const ANSWERED_AT = new Date('2026-12-01T09:30:00.000Z');

const responseRow = {
  assignment_id: 'assignment-1',
  freelancer_user_id: 'user-5',
  kind: 'declined' as const,
  reasons: [] as string[],
  note: '',
  proposal: '',
  answered_at: ANSWERED_AT,
};

const openAssignment: Assignment = {
  id: 'assignment-1',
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

const freelancer: AssignmentViewer = { userId: 'user-5', roles: ['freelancer'], organizationId: null };

describe('toAssignmentResponse', () => {
  it('maps each kind to the shape the dashboard reads', () => {
    expect(toAssignmentResponse(responseRow)).toEqual({ kind: 'declined', at: ANSWERED_AT.toISOString() });

    expect(toAssignmentResponse({ ...responseRow, kind: 'negotiating', proposal: '$1.30/word' })).toEqual({
      kind: 'negotiating',
      proposal: '$1.30/word',
      at: ANSWERED_AT.toISOString(),
    });
  });
});

describe('listAssignmentResponses', () => {
  beforeEach(() => jest.clearAllMocks());

  it('keys the saved answers by assignment id', async () => {
    queryMock.mockResolvedValue({ rows: [responseRow] });

    const responses = await listAssignmentResponses('user-5');

    expect(String(queryMock.mock.calls[0][0])).toContain('FROM assignment_responses');
    expect(queryMock.mock.calls[0][1]).toEqual(['user-5']);
    expect(responses['assignment-1']).toEqual({ kind: 'declined', at: ANSWERED_AT.toISOString() });
  });
});

describe('saveAssignmentResponse', () => {
  beforeEach(() => jest.clearAllMocks());

  it('upserts and clears the fields the chosen kind does not use', async () => {
    queryMock.mockResolvedValue({ rows: [{ ...responseRow, kind: 'negotiating', proposal: '$1.30/word' }] });

    const saved = await saveAssignmentResponse(
      '11111111-1111-4111-8111-111111111111',
      'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
      { kind: 'negotiating', proposal: '$1.30/word' }
    );

    const [sql, params] = queryMock.mock.calls[0];
    expect(String(sql)).toContain('ON CONFLICT (assignment_id, freelancer_user_id) DO UPDATE');
    expect(params).toEqual([
      '11111111-1111-4111-8111-111111111111',
      'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
      'negotiating',
      [],
      '',
      '$1.30/word',
    ]);
    expect(saved).toEqual({
      kind: 'negotiating',
      proposal: '$1.30/word',
      at: ANSWERED_AT.toISOString(),
    });
  });

  it('clears the feedback columns for a bare decline', async () => {
    queryMock.mockResolvedValue({ rows: [{ ...responseRow, kind: 'declined' }] });

    await saveAssignmentResponse('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee', {
      kind: 'declined',
    });

    expect(queryMock.mock.calls[0][1]).toEqual([
      '11111111-1111-4111-8111-111111111111',
      'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
      'declined',
      [],
      '',
      '',
    ]);
  });

  it('rejects ids that are not UUIDs without touching the database', async () => {
    await expect(
      saveAssignmentResponse('not-a-uuid', 'user-5', { kind: 'negotiating', proposal: '$1.30/word' })
    ).resolves.toBeNull();
    expect(queryMock).not.toHaveBeenCalled();
  });
});

describe('deleteAssignmentResponse', () => {
  beforeEach(() => jest.clearAllMocks());

  const assignmentId = '11111111-1111-4111-8111-111111111111';
  const freelancerId = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';

  it('reports whether a stored answer was removed', async () => {
    queryMock.mockResolvedValue({ rowCount: 1 });
    await expect(deleteAssignmentResponse(assignmentId, freelancerId)).resolves.toBe(true);

    queryMock.mockResolvedValue({ rowCount: 0 });
    await expect(deleteAssignmentResponse(assignmentId, freelancerId)).resolves.toBe(false);
  });

  it('does not query for an invalid id', async () => {
    await expect(deleteAssignmentResponse('nope', freelancerId)).resolves.toBe(false);
    expect(queryMock).not.toHaveBeenCalled();
  });
});

describe('canAnswerAssignment', () => {
  it('lets a freelancer answer an open assignment', () => {
    expect(canAnswerAssignment(freelancer, openAssignment)).toBe(true);
  });

  it('lets an invited freelancer answer, and nobody else', () => {
    const invited: Assignment = { ...openAssignment, status: 'invited', invitedUserIds: ['user-5'] };
    expect(canAnswerAssignment(freelancer, invited)).toBe(true);

    const someoneElse = { ...invited, invitedUserIds: ['user-9'] };
    expect(canAnswerAssignment(freelancer, someoneElse)).toBe(false);
  });

  it('stops answers once the assignment is assigned', () => {
    expect(canAnswerAssignment(freelancer, { ...openAssignment, status: 'assigned' })).toBe(false);
  });

  it('never lets an editor or a missing viewer answer', () => {
    const editor: AssignmentViewer = { userId: 'user-1', roles: ['editor'], organizationId: 'org-1' };
    expect(canAnswerAssignment(editor, openAssignment)).toBe(false);
    expect(canAnswerAssignment(null, openAssignment)).toBe(false);
  });
});
