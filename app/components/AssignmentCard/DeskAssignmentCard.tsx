import type { ReactNode } from 'react';
import type { AssignmentStatus, DeskAssignment } from '../../types/dashboard.types';
import { formatDeadline } from '../../utils/dashboard.utils';
import { assignmentPay } from '../../utils/assignment.utils';
import AssignmentCardLayout from './AssignmentCardLayout';
import styles from './AssignmentCard.module.css';

type DeskAssignmentCardProps = {
  assignment: DeskAssignment;
  /** the status pill, worded for whoever is looking: "Open" to an editor, "Invited" to a freelancer */
  status: { tone: AssignmentStatus; label: string };
  /** where clicking the card goes; without it the title is plain text */
  href?: string;
  /** what sits under the details, e.g. the freelancer's answer or the editor's interest line */
  footer?: ReactNode;
};

/** The assignment card both desks show, so editors and freelancers see the same thing. */
export default function DeskAssignmentCard({ assignment: a, status, href, footer }: DeskAssignmentCardProps) {
  return (
    <AssignmentCardLayout
      className={styles.desk}
      title={a.title}
      category={a.category}
      status={status}
      urgent={a.urgent}
      href={href}
      contact={[a.contact.name, a.contact.desk].filter(Boolean).join(' · ')}
      details={[
        { label: 'Location', value: a.location },
        { label: 'Compensation', value: assignmentPay(a) },
        { label: 'Deadline', value: a.deadline ? formatDeadline(a.deadline) : '—' },
        { label: 'Type / length', value: [a.type, a.length].filter(Boolean).join(' · ') },
      ]}
      footer={footer}
    />
  );
}
