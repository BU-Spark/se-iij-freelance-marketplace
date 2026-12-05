import { db } from './db';

/** The signed-in person's own `users` id; null before onboarding has written their row. */
export async function userIdFor(clerkId: string): Promise<string | null> {
  const { rows } = await db.query<{ id: string }>('SELECT id FROM users WHERE clerk_id = $1', [clerkId]);
  return rows[0]?.id ?? null;
}
