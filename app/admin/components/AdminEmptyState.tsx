import type { ReactNode } from 'react';
import styles from '../admin.module.css';

/** The calm end of a list: nothing queued, nothing matched, or nothing has happened yet */
export default function AdminEmptyState({ title, hint }: { title: string; hint?: ReactNode }) {
  return (
    <p className={styles.emptyCard} role="status">
      <strong>{title}</strong>
      {hint}
    </p>
  );
}
