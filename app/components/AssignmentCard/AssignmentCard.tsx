import type { AssignmentStatus, DeskAssignment } from '../../types/dashboard.types';
import DeskAssignmentCard from './DeskAssignmentCard';
import styles from './AssignmentCard.module.css';

const STATUS_LABEL: Record<AssignmentStatus, string> = {
  open: 'Open',
  invited: 'Invited',
  assigned: 'Assigned',
  closed: 'Closed',
};

type AssignmentCardProps = {
  assignment: DeskAssignment;
  /** name of the freelancer it was assigned to, if any */
  assignedName?: string;
  /** if given, shows a "Review candidates →" button when people are invited */
  onReview?: () => void;
};

// "4 invited", or "Assigned to Marcus Thorne"
function candidateText(a: DeskAssignment, assignedName?: string): string {
  if (a.status === 'assigned') return assignedName ? `Assigned to ${assignedName}` : 'Assigned';
  const invited = a.invitedIds?.length ?? 0;
  return invited > 0 ? `${invited} invited` : 'No one invited yet';
}

export default function AssignmentCard({ assignment: a, assignedName, onReview }: AssignmentCardProps) {
  const canReview = onReview && a.status !== 'assigned' && a.status !== 'closed' && (a.invitedIds?.length ?? 0) > 0;

  // the same card the freelancer sees; only the status wording and the footer are the editor's own
  return (
    <DeskAssignmentCard
      assignment={a}
      status={{ tone: a.status, label: STATUS_LABEL[a.status] }}
      href={a.href}
      footer={
        <div className={styles.footer}>
          <p className={styles.candidates}>{candidateText(a, assignedName)}</p>
          {canReview && (
            <button type="button" className={styles.review} onClick={onReview}>
              Review candidates →
            </button>
          )}
        </div>
      }
    />
  );
}
