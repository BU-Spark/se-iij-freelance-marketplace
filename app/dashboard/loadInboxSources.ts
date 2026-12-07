import { listInvitesForFreelancer } from '../../lib/roster';
import type { ProfileRole } from '../types/profile.types';
import type { InboxSources } from '../types/inbox.types';

async function loadSavedBy(clerkId: string): Promise<InboxSources['savedBy']> {
  return (await listInvitesForFreelancer(clerkId)).map((invite) => ({
    editorId: invite.editorId,
    editorName: invite.editorName,
    invitedAt: invite.invitedAt,
    answered: invite.status !== 'pending',
  }));
}

/** The inbox updates read on the server: roster invites, for someone who freelances */
export async function loadInboxSources(clerkId: string, roles: ProfileRole[]): Promise<InboxSources> {
  if (!roles.includes('freelancer')) return { savedBy: [] };

  try {
    return { savedBy: await loadSavedBy(clerkId) };
  } catch (error) {
    // a failed read leaves the inbox empty rather than blocking the page
    console.error('Could not load updates for the inbox.', error);
    return { savedBy: [] };
  }
}
