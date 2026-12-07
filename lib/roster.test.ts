/**
 * @jest-environment node
 */
import { db } from './db';
import { sendRosterInvitation } from './invitations';
import {
  addRosterContact,
  inviteFreelancers,
  linkRosterContacts,
  listInvitesForFreelancer,
  listRoster,
  listSavedIds,
  loadEditorRoster,
  removeFromRoster,
  removeRosterContact,
  respondToInvite,
} from './roster';
import type { RosterRow } from '../app/utils/roster.utils';

jest.mock('./db', () => ({ db: { query: jest.fn() } }));
jest.mock('./invitations', () => ({ sendRosterInvitation: jest.fn() }));

const queryMock = db.query as jest.Mock;
const sendMock = sendRosterInvitation as jest.Mock;

const row: RosterRow = {
  id: 'user-1',
  first_name: 'Sarah',
  last_name: 'Jenkins',
  location: 'Leeds, UK',
  beats: ['Politics'],
  beat_tags: [],
  work_mediums: ['Text'],
  availability: {
    timezone: 'UTC',
    days: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'],
    typicalWorkingWindow: { startsAt: '09:00', endsAt: '17:00' },
  },
};

describe('listRoster', () => {
  beforeEach(() => jest.clearAllMocks());

  it('only selects people who still hold the freelancer role, and copes with none', async () => {
    queryMock.mockResolvedValue({ rows: [] });

    await expect(listRoster()).resolves.toEqual([]);

    const [sql] = queryMock.mock.calls[0] as [string];
    expect(sql).toContain('JOIN freelancers');
    expect(sql).toContain("'freelancer' = ANY(u.roles)");
    // editors see someone as available when they have marked themselves free right now
    expect(sql).toContain('u.available_now');

    queryMock.mockRejectedValue(new Error('db down'));
    await expect(listRoster()).rejects.toThrow('db down');
  });

  it('maps the rows onto roster cards', async () => {
    queryMock.mockResolvedValue({ rows: [row] });

    const [member] = await listRoster(new Date('2026-11-04T12:00:00.000Z'));

    expect(member).toMatchObject({
      id: 'user-1',
      name: 'Sarah Jenkins',
      specialty: 'Politics',
      city: 'Leeds, UK',
      status: 'available',
    });
  });
});

describe('loadEditorRoster', () => {
  beforeEach(() => jest.clearAllMocks());

  it('puts every saved freelancer on the roster, whatever they answered', async () => {
    queryMock
      .mockResolvedValueOnce({ rows: [{ id: 'editor-1' }] })
      .mockResolvedValueOnce({
        rows: [
          { ...row, invited_at: null, status: null, notified: null },
          {
            ...row,
            id: 'user-2',
            first_name: 'Amara',
            invited_at: '2026-11-01T10:00:00.000Z',
            status: 'accepted',
            notified: false,
          },
          {
            ...row,
            id: 'user-3',
            first_name: 'Jonah',
            invited_at: '2026-11-09T10:00:00.000Z',
            status: 'pending',
            notified: true,
          },
          {
            ...row,
            id: 'user-4',
            first_name: 'Rosa',
            invited_at: '2026-11-02T10:00:00.000Z',
            status: 'declined',
            notified: true,
          },
        ],
      })
      .mockResolvedValueOnce({ rows: [] });

    const { members, invitable, contacts } = await loadEditorRoster('clerk-1', new Date('2026-11-04T12:00:00.000Z'));

    expect(invitable.map((m) => m.id)).toEqual(['user-1']);
    expect(invitable[0].invitedAt).toBeUndefined();
    // a silent favorite, a notified one and a declined one are all still saved
    expect(members.map((m) => m.id)).toEqual(['user-2', 'user-3', 'user-4']);
    expect(members.map((m) => [m.inviteStatus, m.notified])).toEqual([
      ['accepted', false],
      ['pending', true],
      ['declined', true],
    ]);
    expect(contacts).toEqual([]);

    const [joinSql, params] = queryMock.mock.calls[1] as [string, unknown[]];
    expect(joinSql).toContain('LEFT JOIN roster_invites');
    expect(joinSql).toContain('u.available_now');
    expect(joinSql).toContain('r.notified');
    expect(params).toEqual(['editor-1']);
  });

  it('gives an empty roster when onboarding has not written the editor row', async () => {
    queryMock.mockResolvedValue({ rows: [] });

    await expect(loadEditorRoster('clerk-missing')).resolves.toEqual({ members: [], invitable: [], contacts: [] });
    expect(queryMock).toHaveBeenCalledTimes(1);
  });

  it('draws email invitations as cards, with where each one stands', async () => {
    queryMock
      .mockResolvedValueOnce({ rows: [{ id: 'editor-1' }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({
        rows: [
          { id: 'contact-1', email: 'jo@newsroom.example', invited_at: '2026-11-20T10:00:00.000Z', notified: false },
          { id: 'contact-2', email: 'sam@newsroom.example', invited_at: '2026-11-21T10:00:00.000Z', notified: true },
        ],
      });

    const { contacts } = await loadEditorRoster('clerk-1');

    expect(contacts[0]).toMatchObject({
      id: 'contact-1',
      name: 'Invited freelancer',
      email: 'jo@newsroom.example',
      pendingEmail: true,
      invitedAt: '2026-11-20T10:00:00.000Z',
      notified: false,
      inviteStatus: 'accepted',
    });
    expect(contacts[1]).toMatchObject({ notified: true, inviteStatus: 'pending' });
    expect(queryMock.mock.calls[2][0]).toContain('FROM roster_contacts');
  });
});

describe('inviteFreelancers', () => {
  beforeEach(() => jest.clearAllMocks());

  it('saves real freelancers silently by default, so they are on the roster straight away', async () => {
    queryMock.mockResolvedValueOnce({ rows: [{ id: 'editor-1' }] }).mockResolvedValueOnce({
      rows: [
        {
          freelancer_user_id: 'user-2',
          invited_at: '2026-11-11T09:00:00.000Z',
          status: 'accepted',
          notified: false,
        },
      ],
    });

    await expect(inviteFreelancers('clerk-1', ['user-2'])).resolves.toEqual({
      saved: [
        {
          freelancerId: 'user-2',
          invitedAt: '2026-11-11T09:00:00.000Z',
          status: 'accepted',
          notified: false,
        },
      ],
    });

    const [sql, params] = queryMock.mock.calls[1] as [string, unknown[]];
    expect(sql).toContain("'freelancer' = ANY(u.roles)");
    // a declined row reopens rather than being ignored
    expect(sql).toContain("WHERE roster_invites.status = 'declined'");
    // a silent favorite can later be upgraded to a notification
    expect(sql).toContain('EXCLUDED.notified AND NOT roster_invites.notified');
    expect(params).toEqual(['editor-1', ['user-2'], false]);
  });

  it('can tell the freelancer, which starts a pending notification', async () => {
    queryMock.mockResolvedValueOnce({ rows: [{ id: 'editor-1' }] }).mockResolvedValueOnce({
      rows: [
        {
          freelancer_user_id: 'user-2',
          invited_at: '2026-11-11T09:00:00.000Z',
          status: 'pending',
          notified: true,
        },
      ],
    });

    await expect(inviteFreelancers('clerk-1', ['user-2'], true)).resolves.toEqual({
      saved: [
        {
          freelancerId: 'user-2',
          invitedAt: '2026-11-11T09:00:00.000Z',
          status: 'pending',
          notified: true,
        },
      ],
    });

    const [, params] = queryMock.mock.calls[1] as [string, unknown[]];
    expect(params).toEqual(['editor-1', ['user-2'], true]);
  });

  it('returns null when the signed-in person has no row yet', async () => {
    queryMock.mockResolvedValue({ rows: [] });

    await expect(inviteFreelancers('clerk-missing', ['user-2'])).resolves.toBeNull();
    expect(queryMock).toHaveBeenCalledTimes(1);
  });
});

describe('removeFromRoster', () => {
  beforeEach(() => jest.clearAllMocks());

  it('tells "removed" apart from "was not on the roster"', async () => {
    queryMock.mockResolvedValueOnce({ rows: [{ id: 'editor-1' }] }).mockResolvedValueOnce({ rowCount: 1 });
    await expect(removeFromRoster('clerk-1', 'user-2')).resolves.toBe(true);

    queryMock.mockResolvedValueOnce({ rows: [{ id: 'editor-1' }] }).mockResolvedValueOnce({ rowCount: 0 });
    await expect(removeFromRoster('clerk-1', 'user-2')).resolves.toBe(false);
  });

  it('returns null when the signed-in person has no row yet', async () => {
    queryMock.mockResolvedValue({ rows: [] });

    await expect(removeFromRoster('clerk-missing', 'user-2')).resolves.toBeNull();
  });
});

describe('listSavedIds', () => {
  beforeEach(() => jest.clearAllMocks());

  it('lists the freelancers this editor saved', async () => {
    queryMock
      .mockResolvedValueOnce({ rows: [{ id: 'editor-1' }] })
      .mockResolvedValueOnce({ rows: [{ freelancer_user_id: 'user-2' }, { freelancer_user_id: 'user-3' }] });

    await expect(listSavedIds('clerk-1')).resolves.toEqual(['user-2', 'user-3']);
  });

  it('gives nothing when the person has no row yet', async () => {
    queryMock.mockResolvedValue({ rows: [] });

    await expect(listSavedIds('clerk-missing')).resolves.toEqual([]);
  });
});

describe('listInvitesForFreelancer', () => {
  beforeEach(() => jest.clearAllMocks());

  it('names the editor, their newsroom and puts unanswered invitations first', async () => {
    const organizationId = '9f1d6c3e-2b4a-4c8d-9e7f-1a2b3c4d5e6f';

    queryMock.mockResolvedValueOnce({ rows: [{ id: 'freelancer-1' }] }).mockResolvedValueOnce({
      rows: [
        {
          editor_user_id: 'editor-1',
          invited_at: '2026-11-09T10:00:00.000Z',
          status: 'pending',
          first_name: 'Jane',
          last_name: 'Doe',
          organization_id: organizationId,
          organization_name: 'Harbor Desk',
        },
        {
          editor_user_id: 'editor-2',
          invited_at: '2026-11-01T10:00:00.000Z',
          status: 'accepted',
          first_name: null,
          last_name: null,
          organization_id: 'meridian',
          organization_name: null,
        },
        {
          editor_user_id: 'editor-3',
          invited_at: '2026-10-01T10:00:00.000Z',
          status: 'pending',
          first_name: 'Sam',
          last_name: 'Lee',
          organization_id: null,
          organization_name: null,
        },
      ],
    });

    const invites = await listInvitesForFreelancer('clerk-1');

    expect(invites[0]).toEqual({
      editorId: 'editor-1',
      editorName: 'Jane Doe',
      organizationId,
      organizationName: 'Harbor Desk',
      invitedAt: '2026-11-09T10:00:00.000Z',
      status: 'pending',
    });
    // built-in newsrooms have no organizations row, so their sample name fills in
    expect(invites[1]).toMatchObject({
      editorName: 'An editor',
      organizationId: 'meridian',
      organizationName: 'The Meridian Post',
      status: 'accepted',
    });
    expect(invites[2]).not.toHaveProperty('organizationName');

    const [sql] = queryMock.mock.calls[1] as [string];
    expect(sql).toContain("CASE r.status WHEN 'pending' THEN 0 ELSE 1 END");
    expect(sql).toContain('LEFT JOIN organizations');
    // silent favorites are never shown to the freelancer
    expect(sql).toContain('r.notified');
  });

  it('gives nothing when the person has no row yet', async () => {
    queryMock.mockResolvedValue({ rows: [] });

    await expect(listInvitesForFreelancer('clerk-missing')).resolves.toEqual([]);
  });
});

describe('respondToInvite', () => {
  beforeEach(() => jest.clearAllMocks());

  it('answers the invite addressed to the signed-in freelancer', async () => {
    queryMock.mockResolvedValueOnce({ rows: [{ id: 'freelancer-1' }] }).mockResolvedValueOnce({ rowCount: 1 });

    await expect(respondToInvite('clerk-1', 'editor-1', 'accepted')).resolves.toBe(true);

    const [sql, params] = queryMock.mock.calls[1] as [string, unknown[]];
    expect(sql).toContain('AND notified');
    expect(sql).toContain("AND status = 'pending'");
    expect(params).toEqual(['editor-1', 'freelancer-1', 'accepted']);
  });

  it('says so when there was nothing pending to answer', async () => {
    queryMock.mockResolvedValueOnce({ rows: [{ id: 'freelancer-1' }] }).mockResolvedValueOnce({ rowCount: 0 });

    await expect(respondToInvite('clerk-1', 'editor-1', 'declined')).resolves.toBe(false);
  });

  it('returns null when the person has no row yet', async () => {
    queryMock.mockResolvedValue({ rows: [] });

    await expect(respondToInvite('clerk-missing', 'editor-1', 'accepted')).resolves.toBeNull();
  });
});

describe('addRosterContact', () => {
  beforeEach(() => jest.clearAllMocks());

  it('saves an email that already belongs to a freelancer as a roster member', async () => {
    queryMock
      .mockResolvedValueOnce({ rows: [{ id: 'editor-1' }] })
      .mockResolvedValueOnce({ rows: [{ id: 'user-2', is_freelancer: true }] })
      .mockResolvedValueOnce({
        rows: [
          { freelancer_user_id: 'user-2', invited_at: '2026-11-11T09:00:00.000Z', status: 'accepted', notified: false },
        ],
      });

    await expect(addRosterContact('clerk-1', '  Jo@Newsroom.example ', false)).resolves.toEqual({
      kind: 'member',
      saved: { freelancerId: 'user-2', invitedAt: '2026-11-11T09:00:00.000Z', status: 'accepted', notified: false },
    });

    const [lookupSql, lookupParams] = queryMock.mock.calls[1] as [string, unknown[]];
    expect(lookupSql).toContain('lower(email)');
    expect(lookupParams).toEqual(['jo@newsroom.example']);
    expect(sendMock).not.toHaveBeenCalled();
  });

  it('records an email that has no account and sends the invitation when asked', async () => {
    queryMock
      .mockResolvedValueOnce({ rows: [{ id: 'editor-1' }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({
        rows: [
          { id: 'contact-1', email: 'jo@newsroom.example', invited_at: '2026-11-20T10:00:00.000Z', notified: false },
        ],
      })
      .mockResolvedValueOnce({ rowCount: 1 });
    sendMock.mockResolvedValue(true);

    await expect(addRosterContact('clerk-1', 'jo@newsroom.example', true)).resolves.toEqual({
      kind: 'contact',
      contact: { id: 'contact-1', email: 'jo@newsroom.example', invitedAt: '2026-11-20T10:00:00.000Z', notified: true },
    });

    expect(sendMock).toHaveBeenCalledWith('jo@newsroom.example');
    expect(queryMock.mock.calls[3][0]).toContain('UPDATE roster_contacts');
  });

  it('keeps the contact saved when the invitation cannot be sent', async () => {
    queryMock
      .mockResolvedValueOnce({ rows: [{ id: 'editor-1' }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({
        rows: [
          { id: 'contact-1', email: 'jo@newsroom.example', invited_at: '2026-11-20T10:00:00.000Z', notified: false },
        ],
      });
    sendMock.mockResolvedValue(false);

    await expect(addRosterContact('clerk-1', 'jo@newsroom.example', true)).resolves.toEqual({
      kind: 'contact',
      contact: {
        id: 'contact-1',
        email: 'jo@newsroom.example',
        invitedAt: '2026-11-20T10:00:00.000Z',
        notified: false,
      },
    });

    expect(queryMock).toHaveBeenCalledTimes(3);
  });

  it('does not email when the notify flag is off', async () => {
    queryMock
      .mockResolvedValueOnce({ rows: [{ id: 'editor-1' }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({
        rows: [
          { id: 'contact-1', email: 'jo@newsroom.example', invited_at: '2026-11-20T10:00:00.000Z', notified: false },
        ],
      });

    await expect(addRosterContact('clerk-1', 'jo@newsroom.example')).resolves.toMatchObject({
      kind: 'contact',
      contact: { notified: false },
    });
    expect(sendMock).not.toHaveBeenCalled();
  });

  it('refuses the editor’s own email', async () => {
    queryMock
      .mockResolvedValueOnce({ rows: [{ id: 'editor-1' }] })
      .mockResolvedValueOnce({ rows: [{ id: 'editor-1', is_freelancer: false }] });

    await expect(addRosterContact('clerk-1', 'me@newsroom.example')).resolves.toEqual({ kind: 'self' });
    expect(queryMock).toHaveBeenCalledTimes(2);
  });

  it('returns null when the signed-in person has no row yet', async () => {
    queryMock.mockResolvedValue({ rows: [] });

    await expect(addRosterContact('clerk-missing', 'jo@newsroom.example')).resolves.toBeNull();
    expect(queryMock).toHaveBeenCalledTimes(1);
  });
});

describe('removeRosterContact', () => {
  beforeEach(() => jest.clearAllMocks());

  it('tells "removed" apart from "was not on the roster"', async () => {
    queryMock.mockResolvedValueOnce({ rows: [{ id: 'editor-1' }] }).mockResolvedValueOnce({ rowCount: 1 });
    await expect(removeRosterContact('clerk-1', 'contact-1')).resolves.toBe(true);

    queryMock.mockResolvedValueOnce({ rows: [{ id: 'editor-1' }] }).mockResolvedValueOnce({ rowCount: 0 });
    await expect(removeRosterContact('clerk-1', 'contact-1')).resolves.toBe(false);
  });

  it('returns null when the signed-in person has no row yet', async () => {
    queryMock.mockResolvedValue({ rows: [] });

    await expect(removeRosterContact('clerk-missing', 'contact-1')).resolves.toBeNull();
  });
});

describe('linkRosterContacts', () => {
  beforeEach(() => jest.clearAllMocks());

  it('moves matching contacts onto the roster and deletes them', async () => {
    const query = jest.fn().mockResolvedValue({ rowCount: 0, rows: [] });
    const client = { query } as unknown as Parameters<typeof linkRosterContacts>[0];

    await linkRosterContacts(client, 'user-1', 'Jo@Newsroom.example');

    expect(query).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO roster_invites'), [
      'user-1',
      'Jo@Newsroom.example',
    ]);
    expect(query).toHaveBeenCalledWith(expect.stringContaining('DELETE FROM roster_contacts'), ['Jo@Newsroom.example']);
    expect(query.mock.calls[0][0]).toContain("CASE WHEN c.notified THEN 'pending' ELSE 'accepted' END");
  });
});
