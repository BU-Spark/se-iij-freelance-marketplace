import { clerkClient } from '@clerk/nextjs/server';
import { db } from './db';
import type { AccountStatus, AdminAccount } from '../app/types/admin.types';
import type { ProfileRole } from '../app/types/profile.types';

/**
 * One `users` row as the Accounts tab needs it. `clerk_id` is the handle Clerk knows the person by,
 * which is what a ban targets; everything else is for display.
 */
export type AccountRow = {
  id: string;
  clerk_id: string;
  email: string;
  first_name: string;
  last_name: string;
  roles: string[];
  suspended_at: string | Date | null;
  suspension_reason: string | null;
  created_at: string | Date;
};

const ACCOUNT_COLUMNS = `
  u.id,
  u.clerk_id,
  u.email,
  u.first_name,
  u.last_name,
  u.roles,
  u.suspended_at,
  u.suspension_reason,
  u.created_at
`;

const isoString = (value: string | Date) =>
  value instanceof Date ? value.toISOString() : new Date(value).toISOString();

const isProfileRole = (value: string): value is ProfileRole => value === 'editor' || value === 'freelancer';

/** A database row as the Accounts tab shows it: suspended means "can no longer sign in" */
export function toAdminAccount(row: AccountRow): AdminAccount {
  const name = `${row.first_name} ${row.last_name}`.trim();

  return {
    id: row.id,
    name: name || row.email,
    email: row.email,
    // The check constraint already keeps this to known roles; filtering drops anything else
    roles: row.roles.filter(isProfileRole),
    status: row.suspended_at ? 'suspended' : 'active',
    ...(row.suspended_at && row.suspension_reason ? { suspensionReason: row.suspension_reason } : {}),
    joinedAt: isoString(row.created_at),
  };
}

/** How many people one visit to the Accounts tab loads; the rest is reached by narrowing the search */
export const ACCOUNTS_PAGE_SIZE = 50;

/** What the Accounts tab can narrow by; every field is optional so the tab can open on everyone */
export type AdminAccountQuery = {
  /** matched against the full name and the email, case-insensitively */
  query?: string;
  status?: AccountStatus;
  role?: ProfileRole;
  limit?: number;
  offset?: number;
};

/**
 * One page of people, newest first, plus how many match in total. The count is its own query so a
 * short last page is never mistaken for the whole list — the tab says "50 of 812".
 */
export async function listAdminAccounts(
  options: AdminAccountQuery = {}
): Promise<{ rows: AdminAccount[]; total: number }> {
  const { query, status, role, limit = ACCOUNTS_PAGE_SIZE, offset = 0 } = options;

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (query) {
    params.push(`%${query}%`);
    conditions.push(
      `(TRIM(u.first_name || ' ' || u.last_name) ILIKE $${params.length} OR u.email ILIKE $${params.length})`
    );
  }

  if (status) {
    conditions.push(status === 'suspended' ? 'u.suspended_at IS NOT NULL' : 'u.suspended_at IS NULL');
  }

  if (role) {
    params.push(role);
    conditions.push(`$${params.length} = ANY(u.roles)`);
  }

  const where = conditions.length ? `WHERE ${conditions.join('\n        AND ')}` : '';

  const counted = await db.query<{ total: string }>(
    `SELECT COUNT(*)::text AS total
       FROM users u
       ${where}`,
    params
  );

  const result = await db.query<AccountRow>(
    `SELECT ${ACCOUNT_COLUMNS}
       FROM users u
       ${where}
      ORDER BY u.created_at DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limit, offset]
  );

  return { rows: result.rows.map(toAdminAccount), total: Number(counted.rows[0]?.total ?? 0) };
}

/** How many accounts can sign in and how many cannot; the overview needs the numbers, not the people */
export async function countAccountsByStatus(): Promise<Record<AccountStatus, number>> {
  const { rows } = await db.query<{ suspended: boolean; total: string }>(
    `SELECT (suspended_at IS NOT NULL) AS suspended, COUNT(*)::text AS total
       FROM users
      GROUP BY 1`
  );

  const counts: Record<AccountStatus, number> = { active: 0, suspended: 0 };
  for (const row of rows) counts[row.suspended ? 'suspended' : 'active'] = Number(row.total);
  return counts;
}

export async function getAccount(userId: string): Promise<AccountRow | null> {
  const result = await db.query<AccountRow>(
    `SELECT ${ACCOUNT_COLUMNS}
       FROM users u
      WHERE u.id = $1`,
    [userId]
  );

  return result.rows[0] ?? null;
}

/**
 * Stops someone signing in and records why. The Clerk ban is the part that actually blocks access,
 * so it happens first: a row that says "suspended" while sign-in still works would be a lie.
 */
export async function suspendAccount(userId: string, reason: string): Promise<AdminAccount | null> {
  const account = await getAccount(userId);
  if (!account) return null;

  const client = await clerkClient();
  await client.users.banUser(account.clerk_id);

  try {
    const result = await db.query<AccountRow>(
      `UPDATE users u
          SET suspended_at = NOW(),
              suspension_reason = $2,
              updated_at = NOW()
        WHERE u.id = $1
        RETURNING ${ACCOUNT_COLUMNS}`,
      [account.id, reason]
    );

    return result.rows[0] ? toAdminAccount(result.rows[0]) : null;
  } catch (error) {
    // Never leave someone banned with no record of why; put their sign-in back and report the failure
    try {
      await (await clerkClient()).users.unbanUser(account.clerk_id);
    } catch (unbanError) {
      console.error('Could not lift the ban after the suspension failed to save.', unbanError);
    }

    throw error;
  }
}

/** Lets someone back in. The unban goes first so a stale row never keeps a person locked out. */
export async function reactivateAccount(userId: string): Promise<AdminAccount | null> {
  const account = await getAccount(userId);
  if (!account) return null;

  const client = await clerkClient();
  await client.users.unbanUser(account.clerk_id);

  const result = await db.query<AccountRow>(
    `UPDATE users u
        SET suspended_at = NULL,
            suspension_reason = NULL,
            updated_at = NOW()
      WHERE u.id = $1
      RETURNING ${ACCOUNT_COLUMNS}`,
    [account.id]
  );

  return result.rows[0] ? toAdminAccount(result.rows[0]) : null;
}
