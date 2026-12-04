import AccountSettings from '../../components/AccountSettings/AccountSettings';
import AdminAccountForm from './AdminAccountForm';
import styles from './account.module.css';

/**
 * The team's own name and sign-in details. Marketplace settings live under /dashboard/settings,
 * which admins are redirected away from, so this is the admin area's equivalent.
 */
export default function AdminAccountPage() {
  return (
    <div className={styles.stack}>
      <AdminAccountForm />

      <section aria-labelledby="admin-security-heading">
        <div className={styles.sectionHead}>
          <h2 id="admin-security-heading">Sign-in &amp; security</h2>
          <p>Your email, password and the devices that are currently signed in.</p>
        </div>
        <AccountSettings allowEmailVerification />
      </section>
    </div>
  );
}
