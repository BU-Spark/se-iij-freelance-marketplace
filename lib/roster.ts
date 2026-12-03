import type { PoolClient } from 'pg';
import { db } from './db';
import { sendRosterInvitation } from './invitations';
import type { RosterInviteStatus, RosterMember } from '../app/types/dashboard.types';
import { toContactMember, toRosterMember, type RosterContactRow, type RosterRow } from '../app/utils/roster.utils';

/**
 * Every freelancer who has finished onboarding, with the answers the roster card shows.
 * The roles check matters because a role row outlives the role being unticked.
 */
const SELECT_FREELANCERS = `
  SELECT
    u.id,
    u.first_name,
    u.last_name,
    u.available_now,
    u.available_until,
    f.location,
    f.beats,
    f.beat_tags,
    f.work_mediums,
    f.availability
  FROM users u
  JOIN freelancers f ON f.user_id = u.id
  WHERE 'freelancer' = ANY(u.roles)
  ORDER BY u.first_name, u.last_name
`;

export async function listRoster(now: Date = new Date()): Promise<RosterMember[]> {
  const { rows } = await db.query<RosterRow>(SELECT_FREELANCERS);
  return rows.map((row) => toRosterMember(row, now));
}

/** A row from the editor's own roster query: the freelancer, plus how this editor's save stands */
type EditorRosterRow = RosterRow & {
  invited_at: string | Date | null;
  status: RosterInviteStatus | null;
  notified: boolean | null;
};

/**
 * The same freelancers, annotated with this editor's save. A LEFT JOIN keeps everyone in the
 * result so the page can offer the rest as people still to save.
 */
const SELECT_EDITOR_ROSTER = `
  SELECT
    u.id,
    u.first_name,
    u.last_name,
    u.available_now,
    u.available_until,
    f.location,
    f.beats,
    f.beat_tags,
    f.work_mediums,
    f.availability,
    r.invited_at,
    r.status,
    r.notified
  FROM users u
  JOIN freelancers f ON f.user_id = u.id
  LEFT JOIN roster_invites r
    ON r.freelancer_user_id = u.id
   AND r.editor_user_id = $1
  WHERE 'freelancer' = ANY(u.roles)
  ORDER BY u.first_name, u.last_name
`;

/** Email-only saves, newest first */
const SELECT_EDITOR_CONTACTS = `
  SELECT id, email, invited_at, notified
    FROM roster_contacts
   WHERE editor_user_id = $1
   ORDER BY invited_at DESC
`;

export type EditorRoster = {
  /** freelancers saved to the roster, with the date they were added */
  members: RosterMember[];
  /** everyone else in the directory, who can still be saved */
  invitable: RosterMember[];
  /** email addresses saved before that person had an account */
  contacts: RosterMember[];
};

const isoString = (value: string | Date) =>
  value instanceof Date ? value.toISOString() : new Date(value).toISOString();

/** The signed-in person's own `users` id; null before onboarding has written their row */
async function userIdFor(clerkId: string): Promise<string | null> {
  const { rows } = await db.query<{ id: string }>('SELECT id FROM users WHERE clerk_id = $1', [clerkId]);
  return rows[0]?.id ?? null;
}

/**
 * Whose roster? The signed-in editor's, split into the people they have saved, the people who
 * could still be saved, and the email addresses waiting for that person to join. A notification
 * answer never changes membership: a decline stays on the roster with the answer recorded, so the
 * editor decides when to remove someone.
 */
export async function loadEditorRoster(editorClerkId: string, now: Date = new Date()): Promise<EditorRoster> {
  const editorId = await userIdFor(editorClerkId);
  if (!editorId) return { members: [], invitable: [], contacts: [] };

  const [{ rows }, { rows: contactRows }] = await Promise.all([
    db.query<EditorRosterRow>(SELECT_EDITOR_ROSTER, [editorId]),
    db.query<RosterContactRow>(SELECT_EDITOR_CONTACTS, [editorId]),
  ]);

  const members: RosterMember[] = [];
  const invitable: RosterMember[] = [];

  for (const row of rows) {
    const member = toRosterMember(row, now);

    if (!row.invited_at || !row.status) {
      invitable.push(member);
    } else {
      members.push({
        ...member,
        invitedAt: isoString(row.invited_at),
        inviteStatus: row.status,
        notified: row.notified === true,
      });
    }
  }

  return { members, invitable, contacts: contactRows.map(toContactMember) };
}

/** The freelancer ids this editor has already saved, for marking the talent directory */
export async function listSavedIds(editorClerkId: string): Promise<string[]> {
  const editorId = await userIdFor(editorClerkId);
  if (!editorId) return [];

  const { rows } = await db.query<{ freelancer_user_id: string }>(
    `SELECT freelancer_user_id
       FROM roster_invites
      WHERE editor_user_id = $1`,
    [editorId]
  );

  return rows.map((row) => row.freelancer_user_id);
}

export type InviteResult = {
  saved: {
    freelancerId: string;
    invitedAt: string;
    status: RosterInviteStatus;
    notified: boolean;
  }[];
};

type SavedInviteRow = {
  freelancer_user_id: string;
  invited_at: string | Date;
  status: RosterInviteStatus;
  notified: boolean;
};

/** The membership upsert shared by a direct save and an email that matches a freelancer */
const SAVE_INVITES_SQL = `
  INSERT INTO roster_invites (editor_user_id, freelancer_user_id, status, notified)
  SELECT $1, u.id,
         CASE WHEN $3 THEN 'pending' ELSE 'accepted' END,
         $3
    FROM users u
   WHERE u.id = ANY($2::uuid[])
     AND 'freelancer' = ANY(u.roles)
     AND u.id <> $1
  ON CONFLICT (editor_user_id, freelancer_user_id) DO UPDATE
     SET status = EXCLUDED.status,
         notified = EXCLUDED.notified,
         invited_at = NOW(),
         responded_at = NULL
   WHERE roster_invites.status = 'declined'
      OR (EXCLUDED.notified AND NOT roster_invites.notified)
  RETURNING freelancer_user_id, invited_at, status, notified
`;

async function saveInvites(editorId: string, freelancerIds: string[], notify: boolean) {
  const { rows } = await db.query<SavedInviteRow>(SAVE_INVITES_SQL, [editorId, freelancerIds, notify]);

  return rows.map((row) => ({
    freelancerId: row.freelancer_user_id,
    invitedAt: isoString(row.invited_at),
    status: row.status,
    notified: row.notified,
  }));
}

/**
 * Saves freelancers to this editor's roster. Only accounts that really hold the freelancer role
 * are taken. Saving is immediate: the row is the membership, so nobody has to accept before they
 * can be pitched or assigned. `notify` optionally tells the freelancer, and their answer is
 * recorded without changing the roster. A declined row reopens when saved again.
 * Returns null when the signed-in person has no `users` row yet.
 */
export async function inviteFreelancers(
  editorClerkId: string,
  freelancerIds: string[],
  notify = false
): Promise<InviteResult | null> {
  const editorId = await userIdFor(editorClerkId);
  if (!editorId) return null;

  return { saved: await saveInvites(editorId, freelancerIds, notify) };
}

/**
 * Takes someone off the roster. True when a row was deleted, false when they were not on it,
 * null when the signed-in person has no `users` row yet.
 */
export async function removeFromRoster(editorClerkId: string, freelancerId: string): Promise<boolean | null> {
  const editorId = await userIdFor(editorClerkId);
  if (!editorId) return null;

  const result = await db.query(
    `DELETE FROM roster_invites
      WHERE editor_user_id = $1
        AND freelancer_user_id = $2`,
    [editorId, freelancerId]
  );

  return (result.rowCount ?? 0) > 0;
}

/** An email-only save on an editor's roster, before that person has an account */
export type RosterContact = {
  id: string;
  email: string;
  invitedAt: string;
  notified: boolean;
};

export type AddContactResult =
  | { kind: 'self' }
  | { kind: 'member'; saved?: InviteResult['saved'][number] }
  | { kind: 'contact'; contact: RosterContact };

/**
 * Saves an email address to the editor's roster, whether or not it belongs to an account yet.
 * An address that is already a freelancer becomes a normal roster row; anything else waits in
 * `roster_contacts` until that person finishes onboarding. `notify` sends a Clerk invitation.
 */
export async function addRosterContact(
  editorClerkId: string,
  rawEmail: string,
  notify = false
): Promise<AddContactResult | null> {
  const editorId = await userIdFor(editorClerkId);
  if (!editorId) return null;

  const email = rawEmail.trim().toLowerCase();

  const { rows: matches } = await db.query<{ id: string; is_freelancer: boolean }>(
    `SELECT id, 'freelancer' = ANY(roles) AS is_freelancer
       FROM users
      WHERE lower(email) = $1
      LIMIT 1`,
    [email]
  );

  const match = matches[0];
  if (match?.id === editorId) return { kind: 'self' };

  if (match?.is_freelancer) {
    const [saved] = await saveInvites(editorId, [match.id], notify);
    return { kind: 'member', saved };
  }

  const { rows } = await db.query<{ id: string; email: string; invited_at: string | Date; notified: boolean }>(
    `INSERT INTO roster_contacts (editor_user_id, email)
     VALUES ($1, $2)
     ON CONFLICT (editor_user_id, lower(email)) DO UPDATE SET email = EXCLUDED.email
     RETURNING id, email, invited_at, notified`,
    [editorId, email]
  );

  const row = rows[0];
  if (!row) throw new Error('The database did not return the saved contact.');

  let notified = row.notified;
  if (notify && !notified) {
    const sent = await sendRosterInvitation(email);
    if (sent) {
      await db.query('UPDATE roster_contacts SET notified = TRUE WHERE id = $1', [row.id]);
      notified = true;
    }
  }

  return {
    kind: 'contact',
    contact: { id: row.id, email: row.email, invitedAt: isoString(row.invited_at), notified },
  };
}

/**
 * Takes an email-only invitation off the roster. True when a row was deleted, false when it was
 * not there, null when the signed-in person has no `users` row yet.
 */
export async function removeRosterContact(editorClerkId: string, contactId: string): Promise<boolean | null> {
  const editorId = await userIdFor(editorClerkId);
  if (!editorId) return null;

  const result = await db.query(
    `DELETE FROM roster_contacts
      WHERE id = $1
        AND editor_user_id = $2`,
    [contactId, editorId]
  );

  return (result.rowCount ?? 0) > 0;
}

/**
 * Moves any email invitations for this address onto the roster once the person has a freelancer
 * account. Runs inside the onboarding transaction, so the move and the profile save are one unit.
 */
export async function linkRosterContacts(client: PoolClient, userId: string, email: string): Promise<void> {
  await client.query(
    `INSERT INTO roster_invites (editor_user_id, freelancer_user_id, status, notified, invited_at)
     SELECT c.editor_user_id, $1,
            CASE WHEN c.notified THEN 'pending' ELSE 'accepted' END,
            c.notified,
            c.invited_at
       FROM roster_contacts c
      WHERE lower(c.email) = lower($2)
        AND c.editor_user_id <> $1
     ON CONFLICT (editor_user_id, freelancer_user_id) DO NOTHING`,
    [userId, email]
  );

  await client.query('DELETE FROM roster_contacts WHERE lower(email) = lower($1)', [email]);
}

/** A saved-by notification as the freelancer sees it: who saved them, and whether they answered */
export type RosterInvite = {
  /** the editor's `users` id; what the freelancer answers to */
  editorId: string;
  editorName: string;
  organizationId?: string;
  invitedAt: string;
  status: RosterInviteStatus;
};

type InviteRow = {
  editor_user_id: string;
  invited_at: string | Date;
  status: RosterInviteStatus;
  first_name: string | null;
  last_name: string | null;
  organization_id: string | null;
};

const SELECT_INVITES = `
  SELECT
    r.editor_user_id,
    r.invited_at,
    r.status,
    e.first_name,
    e.last_name,
    ed.organization_id
  FROM roster_invites r
  JOIN users e ON e.id = r.editor_user_id
  LEFT JOIN editors ed ON ed.user_id = e.id
  WHERE r.freelancer_user_id = $1
    AND r.notified
  ORDER BY CASE r.status WHEN 'pending' THEN 0 ELSE 1 END, r.invited_at DESC
`;

/** Every editor who chose to tell this freelancer they were saved, unanswered first */
export async function listInvitesForFreelancer(freelancerClerkId: string): Promise<RosterInvite[]> {
  const freelancerId = await userIdFor(freelancerClerkId);
  if (!freelancerId) return [];

  const { rows } = await db.query<InviteRow>(SELECT_INVITES, [freelancerId]);

  return rows.map((row) => {
    const name = `${row.first_name ?? ''} ${row.last_name ?? ''}`.trim();

    return {
      editorId: row.editor_user_id,
      editorName: name || 'An editor',
      ...(row.organization_id ? { organizationId: row.organization_id } : {}),
      invitedAt: isoString(row.invited_at),
      status: row.status,
    };
  });
}

/**
 * Records the freelancer's answer to a notification. Only a pending notification can be answered,
 * so a second answer cannot overwrite the first. The answer never changes roster membership.
 * True when it was answered, false when there was nothing pending, null when the person has no row.
 */
export async function respondToInvite(
  freelancerClerkId: string,
  editorId: string,
  response: Exclude<RosterInviteStatus, 'pending'>
): Promise<boolean | null> {
  const freelancerId = await userIdFor(freelancerClerkId);
  if (!freelancerId) return null;

  const result = await db.query(
    `UPDATE roster_invites
        SET status = $3,
            responded_at = NOW()
      WHERE editor_user_id = $1
        AND freelancer_user_id = $2
        AND notified
        AND status = 'pending'`,
    [editorId, freelancerId, response]
  );

  return (result.rowCount ?? 0) > 0;
}
