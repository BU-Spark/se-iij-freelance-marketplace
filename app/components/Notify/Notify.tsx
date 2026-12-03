import type { RosterMember } from '../../types/dashboard.types';
import { NOTIFY_LABEL, canNotify, notifyState } from '../../utils/favorites.utils';
import styles from './Notify.module.css';

type NotifyProps = {
  member: RosterMember;
  busy?: boolean;
  onNotify: (member: RosterMember) => void;
};

/** Where a favorite's notification stands, plus the button to send one when that is possible */
export default function Notify({ member, busy = false, onNotify }: NotifyProps) {
  const state = notifyState(member);

  return (
    <span className={styles.notify}>
      {state !== 'none' && <span className={`${styles.status} ${styles[state]}`}>{NOTIFY_LABEL[state]}</span>}
      {canNotify(member) && (
        <button
          type="button"
          className={styles.send}
          aria-label={`${state === 'declined' ? 'Notify again' : 'Notify'} ${member.name}`}
          disabled={busy}
          onClick={() => onNotify(member)}
        >
          {state === 'declined' ? 'Notify again' : 'Notify'}
        </button>
      )}
    </span>
  );
}
