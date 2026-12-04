'use client';

import Link from 'next/link';
import { useClerk } from '@clerk/nextjs';
import { usePathname } from 'next/navigation';
import IIJLogo from '../components/IIJLogo/IIJLogo';
import menu from '../components/NavMenu/NavMenu.module.css';
import styles from './admin.module.css';

/** The admin sections, shared by the sidebar, the phone menu and the page heading */
export const ADMIN_TABS = [
  { label: 'Overview', href: '/admin', description: 'What needs attention across the marketplace right now.' },
  { label: 'Inbox', href: '/admin/inbox', description: 'Appeals and flags waiting on the team, newest first.' },
  { label: 'Beats', href: '/admin/beats', description: 'Choose the beats freelancers can pick during onboarding.' },
  {
    label: 'Homepage',
    href: '/admin/homepage',
    description: 'Change the welcome copy on the public homepage.',
  },
  { label: 'Accounts', href: '/admin/accounts', description: 'Find people and suspend or reactivate them.' },
  {
    label: 'My account',
    href: '/admin/account',
    description: 'Your name, and the details you sign in with.',
  },
];

export type SignedInIdentity = { name: string; email: string };

/**
 * The section a nested route belongs to. Longest match first, so /admin/inbox/appeal-1 stays under
 * Inbox instead of being swallowed by Overview, which prefixes every admin path.
 */
const useCurrentTab = () => {
  const pathname = usePathname();
  const match = [...ADMIN_TABS]
    .sort((a, b) => b.href.length - a.href.length)
    .find((tab) => pathname === tab.href || pathname.startsWith(`${tab.href}/`));

  return match ?? ADMIN_TABS[0];
};

/** Logo and name, linking to the overview */
export function AdminBrand() {
  return (
    <Link href="/admin" className={styles.brandLink}>
      <IIJLogo size={34} animated={false} showText={false} />
      <span>
        Story Match <span className={styles.brandTag}>Admin</span>
      </span>
    </Link>
  );
}

/** The list of sections, styled like the app's main menu */
export function AdminNavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const current = useCurrentTab();

  return (
    <nav aria-label="Admin sections">
      <ul className={menu.list}>
        {ADMIN_TABS.map((tab) => (
          <li key={tab.href}>
            <Link
              href={tab.href}
              aria-current={tab === current ? 'page' : undefined}
              className={tab === current ? `${menu.item} ${menu.current}` : menu.item}
              onClick={onNavigate}
            >
              <span className={menu.dot} aria-hidden="true" />
              <span className={menu.itemLabel}>{tab.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Who is signed in, with a way through to their account settings */
export function AdminIdentity({ identity }: { identity: SignedInIdentity }) {
  const initials =
    identity.name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join('') || 'A';

  return (
    <Link href="/admin/account" className={styles.identity} aria-label="Open your account settings">
      <span className={styles.identityInitials} aria-hidden="true">
        {initials}
      </span>
      <span className={styles.identityText}>
        <span className={styles.identityName}>{identity.name}</span>
        {identity.email && <span className={styles.identityEmail}>{identity.email}</span>}
      </span>
    </Link>
  );
}

/** Ends the admin's session and returns them to the home page */
export function AdminSignOut() {
  const { signOut } = useClerk();

  return (
    <button type="button" className={styles.signOut} onClick={() => signOut({ redirectUrl: '/' })}>
      Sign out
    </button>
  );
}

/** The current section's title and what it is for */
export function AdminHeading() {
  const current = useCurrentTab();

  return (
    <>
      <p className={styles.eyebrow}>Story Match team</p>
      <h1 className={styles.title}>{current.label}</h1>
      <p className={styles.description}>{current.description}</p>
    </>
  );
}
