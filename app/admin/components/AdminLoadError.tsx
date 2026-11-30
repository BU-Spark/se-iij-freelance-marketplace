import type { ReactNode } from 'react';
import styles from '../admin.module.css';

/**
 * Shown instead of (or above) a list when the server could not load it. Without this a database
 * outage looks exactly like "nothing to do", which is the one thing an admin must not be told.
 */
export default function AdminLoadError({ what, action }: { what: string; action?: ReactNode }) {
  return (
    <div className={styles.loadError} role="alert">
      <p className={styles.loadErrorTitle}>We couldn&rsquo;t load {what}.</p>
      <p className={styles.loadErrorHint}>
        Something went wrong on our side, so this may be out of date. Reload the page to try again.
      </p>
      {action}
    </div>
  );
}
