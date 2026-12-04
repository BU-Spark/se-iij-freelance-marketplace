import AdminAccountForm from './AdminAccountForm';
import styles from './account.module.css';

/**
 * The admin's own name. Marketplace settings live under /dashboard/settings, which admins are
 * redirected away from, so this is the admin area's equivalent.
 */
export default function AdminAccountPage() {
  return (
    <div className={styles.stack}>
      <AdminAccountForm />
    </div>
  );
}
