import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { isSignedInUserAdmin } from '../../lib/auth';
import { hasProfile, loadProfileRoles } from '../../lib/profile';
import { getActingSession } from '../../lib/viewAs';
import { EditorHeader } from '../components/header/EditorHeader';
import type { ProfileRole } from '../types/profile.types';
import ProfileUnavailable from './ProfileUnavailable';
import ViewAsBanner from './ViewAsBanner';
import { loadInboxSources } from './loadInboxSources';
import styles from './layout.module.css';

/**
 * Nobody sees the dashboard before onboarding has created their profile, so the profile panel
 * can never open on a user with nothing to show. The check fails *closed*: if the profile cannot
 * be read, the desk is not rendered at all. Failing open is how people slipped past onboarding
 * whenever the database was unreachable after a deploy.
 * Admins belong in the admin area, so they are sent there instead — unless they deliberately
 * started viewing someone, in which case the whole frame is built from that person's profile.
 *
 * Every dashboard page shares one header, mounted here so no page can leave it out or set it up
 * differently. It opens on the side of the desk the URL belongs to.
 */
export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const { actingClerkId, viewAs } = await getActingSession();

  if (!actingClerkId) redirect('/login');

  if (!viewAs) {
    let admin = false;

    try {
      admin = await isSignedInUserAdmin();
    } catch (error) {
      console.error('Could not check whether this person is an admin.', error);
    }

    if (admin) redirect('/admin');
  }

  let startedOnboarding = true;
  let profileReadFailed = false;

  try {
    startedOnboarding = await hasProfile(actingClerkId);
  } catch (error) {
    console.error('Could not check the profile before rendering the dashboard.', error);
    profileReadFailed = true;
  }

  // Without proof that onboarding ran, the desk stays shut. Sending them to onboarding instead
  // would be a lie when they have already finished it, so say what happened and offer a retry.
  if (profileReadFailed) return <ProfileUnavailable />;

  // The viewed person should always have a profile; if it vanished, go back to where the admin can
  // pick someone else rather than opening onboarding as them.
  if (!startedOnboarding) redirect(viewAs ? '/admin/accounts' : '/onboarding');

  // Lets the header show the right role switch on first paint; it reloads them from the profile anyway
  let roles: ProfileRole[] = [];

  try {
    roles = await loadProfileRoles(actingClerkId);
  } catch (error) {
    console.error('Could not read the roles for the dashboard header.', error);
  }

  const inboxSources = await loadInboxSources(actingClerkId, roles);

  return (
    <div className={styles.workspace}>
      {viewAs && <ViewAsBanner name={viewAs.targetName} role={viewAs.role} />}
      <EditorHeader initialRoles={roles} inboxSources={inboxSources} readOnly={Boolean(viewAs)} />
      <div className={styles.page}>{children}</div>
    </div>
  );
}
