import Link from 'next/link';
import clsx from 'clsx';
import styles from './admin.module.css';

/**
 * One number on the overview, with the way in to the list behind it. A count that could not be
 * loaded says so instead of showing a confident zero.
 */
export default function MetricCard({
  label,
  value,
  href,
  hint,
}: {
  label: string;
  /** null when the count could not be loaded */
  value: number | null;
  href: string;
  hint: string;
}) {
  return (
    <li className={styles.metric}>
      <p className={styles.metricLabel}>{label}</p>
      <p className={clsx(styles.metricValue, value === null && styles.metricMissing)}>{value === null ? '—' : value}</p>
      {value === null ? (
        <p className={styles.metricNote}>Couldn&rsquo;t load this. Reload the page.</p>
      ) : (
        <Link className={styles.metricLink} href={href}>
          {hint}
          <span aria-hidden="true"> →</span>
        </Link>
      )}
    </li>
  );
}
