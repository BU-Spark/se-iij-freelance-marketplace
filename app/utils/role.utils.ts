// One place for how roles are written, so the admin table, the view-as banner and onboarding agree.

import type { ProfileRole } from '../types/profile.types';
import { PROFILE_ROLE_ORDER } from '../types/profile.types';

/** The label a role is shown under, on the admin table, the view-as banner and the onboarding steps. */
export const ROLE_LABEL: Record<ProfileRole, string> = { editor: 'Editor', freelancer: 'Freelancer' };

/** "Editor", "Freelancer", or "Editor and Freelancer"; `order` decides which is named first. */
export function roleSummary(roles: ProfileRole[], order: ProfileRole[] = PROFILE_ROLE_ORDER): string {
  return order
    .filter((role) => roles.includes(role))
    .map((role) => ROLE_LABEL[role])
    .join(' and ');
}
