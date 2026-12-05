import { db } from './db';
import { userIdFor } from './users';
import type { ViewAsRole } from './viewAsCookie';

/**
 * The audit trail for viewing as someone else. Kept apart from `viewAs.ts` so pages and middleware
 * can resolve the acting user without pulling in the database driver.
 */

/**
 * Records that an admin started viewing someone. Throws when the row cannot be written, so a
 * viewing never opens without a trace.
 */
export async function recordViewAsStart(details: {
  actorClerkId: string;
  targetUserId: string;
  targetClerkId: string;
  targetName: string;
  role: ViewAsRole;
}): Promise<string> {
  const adminUserId = await userIdFor(details.actorClerkId);

  const { rows } = await db.query<{ id: string }>(
    // Starting a new viewing closes any earlier one still open for the same admin, so the log never
    // shows two live sessions for one person.
    `WITH closed AS (
       UPDATE view_as_sessions
          SET ended_at = NOW()
        WHERE admin_clerk_id = $1
          AND ended_at IS NULL
     )
     INSERT INTO view_as_sessions (admin_clerk_id, admin_user_id, target_user_id, target_clerk_id, target_name, role)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id`,
    [details.actorClerkId, adminUserId, details.targetUserId, details.targetClerkId, details.targetName, details.role]
  );

  return rows[0].id;
}

/** Closes an audit row when the admin leaves; a row that is already closed stays as it is */
export async function recordViewAsEnd(auditId: string): Promise<void> {
  await db.query(`UPDATE view_as_sessions SET ended_at = NOW() WHERE id = $1 AND ended_at IS NULL`, [auditId]);
}
