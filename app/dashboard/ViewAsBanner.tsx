'use client';

import { useState } from 'react';
import type { ProfileRole } from '../types/profile.types';
import styles from './layout.module.css';
import { sendJson } from '../utils/api.utils';
import { ROLE_LABEL } from '../utils/role.utils';

/**
 * Says whose workspace is on screen and offers the way back. Viewing is read-only, so the banner
 * also explains why actions are missing rather than letting someone trip over a 403.
 */
export default function ViewAsBanner({ name, role }: { name: string; role: ProfileRole }) {
  const [leaving, setLeaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const leave = async () => {
    setLeaving(true);
    setFailed(false);

    try {
      const body = await sendJson<{ redirectTo?: string; error?: string }>(
        '/api/admin/view-as',
        { method: 'DELETE' },
        'Unable to leave this view.'
      );

      window.location.assign(body?.redirectTo ?? '/admin/accounts');
    } catch (error) {
      console.error('Could not stop viewing this account.', error);
      setFailed(true);
      setLeaving(false);
    }
  };

  return (
    <div className={styles.viewAs}>
      <p>
        <span className={styles.viewAsLabel}>Read only</span>
        You are viewing the app as <strong>{name}</strong> · {ROLE_LABEL[role]}. Changes are turned off.
      </p>
      <button type="button" className={styles.viewAsExit} onClick={() => void leave()} disabled={leaving}>
        {leaving ? 'Leaving…' : 'Exit view'}
      </button>
      {failed && <span className={styles.viewAsError}>Could not leave the view. Try again.</span>}
    </div>
  );
}
