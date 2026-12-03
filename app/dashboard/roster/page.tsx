import { getActingUserId } from '../../../lib/viewAs';
import { loadEditorRoster } from '../../../lib/roster';
import { requireWorkspace } from '../../../lib/workspace';
import type { RosterMember } from '../../types/dashboard.types';
import RosterBrowser from './RosterBrowser';
import styles from './roster.module.css';

// A new save has to show up on the next visit
export const dynamic = 'force-dynamic';

export default async function RosterPage() {
  // The roster belongs to the editor desk
  await requireWorkspace('editor');

  let members: RosterMember[] = [];
  let invitable: RosterMember[] = [];
  let contacts: RosterMember[] = [];
  let loadFailed = false;
  let editorId = '';

  try {
    const userId = await getActingUserId();
    editorId = userId ?? '';
    if (userId) ({ members, invitable, contacts } = await loadEditorRoster(userId));
  } catch (error) {
    console.error('Failed to load the roster.', error);
    loadFailed = true;
  }

  return (
    <div className={styles.shell}>
      <RosterBrowser
        editorId={editorId}
        members={members}
        invitable={invitable}
        contacts={contacts}
        loadFailed={loadFailed}
      />
    </div>
  );
}
