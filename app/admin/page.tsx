import { countOpenAppeals } from '../../lib/appeals';
import { countFlagsByStatus } from '../../lib/flags';
import { countAccountsByStatus } from '../../lib/accounts';
import MetricCard from './MetricCard';
import styles from './admin.module.css';

// The numbers move whenever anyone acts, so they are counted on every visit
export const dynamic = 'force-dynamic';

/**
 * Counts are cheap, and loading them separately means one broken query leaves the rest of the
 * overview usable — never a whole page of zeroes.
 */
async function settle<T>(load: () => Promise<T>): Promise<T | null> {
  try {
    return await load();
  } catch (error) {
    console.error('Could not load a number for the admin overview.', error);
    return null;
  }
}

/** The team's starting point: what is waiting, and the way in to each queue */
export default async function AdminOverviewPage() {
  const [appeals, flags, accounts] = await Promise.all([
    settle(countOpenAppeals),
    settle(countFlagsByStatus),
    settle(countAccountsByStatus),
  ]);

  return (
    <section aria-label="Overview">
      <ul className={styles.metrics}>
        <MetricCard label="Appeals waiting" value={appeals} href="/admin/inbox" hint="Review appeals" />
        <MetricCard
          label="Flags to look at"
          value={flags ? flags.open + flags.reviewing : null}
          href="/admin/inbox"
          hint="Review flags"
        />
        <MetricCard
          label="Suspended accounts"
          value={accounts ? accounts.suspended : null}
          href="/admin/accounts"
          hint="Manage accounts"
        />
      </ul>
    </section>
  );
}
