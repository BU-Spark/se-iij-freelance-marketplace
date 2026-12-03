import { clerkClient } from '@clerk/nextjs/server';

/**
 * Emails a sign-up invitation through Clerk. Clerk owns the email delivery and the sign-up link,
 * so a failure is reported rather than thrown: the editor's roster save still stands.
 */
export async function sendRosterInvitation(email: string): Promise<boolean> {
  try {
    const client = await clerkClient();
    await client.invitations.createInvitation({
      emailAddress: email,
      notify: true,
      // a second click on Notify should not fail just because the first invitation is still open
      ignoreExisting: true,
    });
    return true;
  } catch (error) {
    console.error('Could not send a roster invitation email.', error);
    return false;
  }
}
