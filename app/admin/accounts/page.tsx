import { listAdminAccounts } from '../../../lib/accounts';
import type { AdminAccount } from '../../types/admin.types';
import AccountList from './AccountList';

// A suspension made a moment ago has to show up on the next visit
export const dynamic = 'force-dynamic';

/** Accounts live in the database; a load failure is reported rather than shown as an empty tab. */
export default async function AccountsPage() {
  let accounts: AdminAccount[] = [];
  let loadFailed = false;

  try {
    accounts = await listAdminAccounts();
  } catch (error) {
    console.error('Failed to load the accounts.', error);
    loadFailed = true;
  }

  return <AccountList accounts={accounts} loadFailed={loadFailed} />;
}
