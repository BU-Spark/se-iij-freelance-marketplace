import { listOpenAppeals, type Appeal } from '../../../lib/appeals';
import { listFlags } from '../../../lib/flags';
import AdminInbox from './AdminInbox';
import type { FlagReport } from '../../types/admin.types';

export const dynamic = 'force-dynamic';

/** One inbox for the team: appeals waiting for a second look, and flags raised across the marketplace. */
export default async function AdminInboxPage() {
  let appeals: Appeal[] = [];
  let flags: FlagReport[] = [];
  let loadFailed = false;

  try {
    appeals = await listOpenAppeals();
  } catch (error) {
    console.error('Failed to load the appeals.', error);
    loadFailed = true;
  }

  try {
    flags = await listFlags();
  } catch (error) {
    console.error('Failed to load the flags.', error);
    loadFailed = true;
  }

  return <AdminInbox appeals={appeals} reports={flags} loadFailed={loadFailed} />;
}
