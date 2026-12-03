import { redirect } from 'next/navigation';
import type { ProfileRole } from '../app/types/profile.types';
import { workspaceHome } from '../app/utils/workspace.utils';
import { loadProfileRoles } from './profile';
import { getActingUserId } from './viewAs';

/**
 * Keeps each workspace for the people who hold that role. Onboarding has already run by the time
 * these pages render, so a missing row or a failed lookup fails open rather than locking anyone out.
 * While an admin is viewing as someone, the viewed person's roles decide.
 */
export async function requireWorkspace(role: ProfileRole): Promise<void> {
  const userId = await getActingUserId();

  if (!userId) redirect('/login');

  let roles: ProfileRole[];

  try {
    roles = await loadProfileRoles(userId);
  } catch (error) {
    console.error('Could not check which workspaces this person has.', error);
    return;
  }

  if (roles.length > 0 && !roles.includes(role)) redirect(workspaceHome(roles));
}
