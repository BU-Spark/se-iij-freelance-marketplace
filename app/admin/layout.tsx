import type { ReactNode } from 'react';
import { auth, currentUser } from '@clerk/nextjs/server';
import { ensureBasicUser } from '../../lib/profile';
import AdminHeader from './AdminHeader';
import {
  AdminBrand,
  AdminHeading,
  AdminIdentity,
  AdminNavLinks,
  AdminSignOut,
  type SignedInIdentity,
} from './AdminNav';
import styles from './admin.module.css';

type SignedInAdmin = {
  userId: string;
  identity: SignedInIdentity;
  firstName?: string;
  lastName?: string;
};

/** Who Clerk says is signed in; a failure here only hides the name, it never closes the admin area */
async function readSignedInAdmin(): Promise<SignedInAdmin | null> {
  try {
    const { userId } = await auth();
    if (!userId) return null;

    const user = await currentUser();
    const email = user?.primaryEmailAddress?.emailAddress ?? user?.emailAddresses[0]?.emailAddress ?? '';
    const name = [user?.firstName, user?.lastName].filter(Boolean).join(' ') || email || 'Signed in';

    return {
      userId,
      identity: { name, email },
      firstName: user?.firstName ?? undefined,
      lastName: user?.lastName ?? undefined,
    };
  } catch (error) {
    console.error('Could not read the signed-in admin.', error);
    return null;
  }
}

/**
 * Admins never onboard, so the first visit stores the basics Clerk already knows. A database
 * blip must not close the admin area, so failures are only logged.
 */
async function rememberAdminBasics(admin: SignedInAdmin | null) {
  if (!admin?.identity.email) return;

  try {
    await ensureBasicUser(admin.userId, {
      email: admin.identity.email,
      firstName: admin.firstName,
      lastName: admin.lastName,
    });
  } catch (error) {
    console.error('Could not store the admin basic info.', error);
  }
}

/**
 * The Story Match team's moderation area: a sidebar of sections on desktop, a ☰ menu on phones.
 * Only people whose Clerk public metadata lists admin get past the middleware to reach this, and
 * the app dashboard sends them back here, so there is no link to the app to offer.
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const admin = await readSignedInAdmin();
  await rememberAdminBasics(admin);
  const identity = admin?.identity ?? { name: 'Signed in', email: '' };

  return (
    <div className={styles.shell}>
      <aside className={styles.sidebar}>
        <AdminBrand />
        <AdminNavLinks />
        <div className={styles.sidebarFooter}>
          <AdminIdentity identity={identity} />
          <AdminSignOut />
        </div>
      </aside>
      <div>
        <AdminHeader identity={identity} />
        <div className={styles.header}>
          <AdminHeading />
        </div>
        <main className={styles.main}>{children}</main>
      </div>
    </div>
  );
}
