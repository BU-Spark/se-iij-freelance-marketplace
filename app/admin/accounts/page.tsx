import { countAccountsByStatus, listAdminAccounts } from '../../../lib/accounts';
import { accountFiltersFrom } from '../../utils/admin.utils';
import type { AccountStatus, AdminAccount } from '../../types/admin.types';
import AccountList from './AccountList';

// A suspension made a moment ago has to show up on the next visit
export const dynamic = 'force-dynamic';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Accounts live in the database; a load failure is reported rather than shown as an empty tab. */
export default async function AccountsPage({ searchParams }: { searchParams: SearchParams }) {
  const filters = accountFiltersFrom(await searchParams);

  let accounts: AdminAccount[] = [];
  let total = 0;
  let counts: Record<AccountStatus, number> = { active: 0, suspended: 0 };
  let loadFailed = false;

  try {
    const [page, byStatus] = await Promise.all([
      listAdminAccounts({ query: filters.query, status: filters.status, role: filters.role }),
      countAccountsByStatus(),
    ]);

    accounts = page.rows;
    total = page.total;
    counts = byStatus;
  } catch (error) {
    console.error('Failed to load the accounts.', error);
    loadFailed = true;
  }

  return <AccountList accounts={accounts} total={total} counts={counts} filters={filters} loadFailed={loadFailed} />;
}
