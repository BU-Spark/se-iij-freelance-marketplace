import Avatar from '../Avatar/Avatar';
import PitchStatusPill from '../PitchStatusPill/PitchStatusPill';
import type { ApplicationReview } from '../../types/applications.types';
import { categoryColor } from '../../utils/category.utils';
import { timeAgo } from '../../utils/dashboard.utils';
import styles from './ApplicationListItem.module.css';

type ApplicationListItemProps = {
  application: ApplicationReview;
  /** true for the application currently open on the right */
  selected: boolean;
  onSelect: () => void;
};

/** One assignment application in the editor's Applied list */
export default function ApplicationListItem({ application, selected, onSelect }: ApplicationListItemProps) {
  return (
    // a real button, so it works with the keyboard (Tab + Enter) too
    <button
      type="button"
      className={`${styles.item} ${selected ? styles.selected : ''}`}
      aria-pressed={selected}
      onClick={onSelect}
    >
      <Avatar name={application.name} size={40} />
      <span className={styles.body}>
        <span className={styles.top}>
          <span className={styles.category}>
            <span
              className={styles.dot}
              style={{ background: categoryColor(application.category) }}
              aria-hidden="true"
            />
            {application.category || 'Assignment'}
          </span>
          <span className={styles.kind}>Application</span>
          <PitchStatusPill status={application.status} />
        </span>
        <span className={styles.title}>{application.assignmentTitle}</span>
        <span className={styles.meta}>
          {application.name} · applied {timeAgo(application.submittedAt)}
        </span>
      </span>
    </button>
  );
}
