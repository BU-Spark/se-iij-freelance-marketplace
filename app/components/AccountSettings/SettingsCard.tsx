import { useId, type ReactNode } from 'react';
import styles from './SettingsCard.module.css';

type SettingsCardProps = {
  title: string;
  hint?: string;
  /** Control aligned with the title row, e.g. "Change password". */
  action?: ReactNode;
  /** Red-tinted border for the destructive card. */
  danger?: boolean;
  children?: ReactNode;
};

/** One card per sign-in concern: a heading, an optional hint and action, then the content. */
export default function SettingsCard({ title, hint, action, danger = false, children }: SettingsCardProps) {
  const titleId = useId();

  return (
    <section className={danger ? `${styles.card} ${styles.dangerCard}` : styles.card} aria-labelledby={titleId}>
      <div className={styles.head}>
        <div>
          <h3 id={titleId} className={styles.title}>
            {title}
          </h3>
          {hint && <p className={styles.hint}>{hint}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
