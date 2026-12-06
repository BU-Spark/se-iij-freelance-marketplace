import type { ReactNode } from 'react';
import type { DeskAssignment } from '../../../types/dashboard.types';
import { formatDeadline } from '../../../utils/dashboard.utils';
import AssignmentCardLayout from '../../../components/AssignmentCard/AssignmentCardLayout';
import { taskStatus, taskStatusLabel, taskHref, taskCompensation } from '../freelancer.utils';
import styles from '../freelancer.module.css';

/** `footer` holds controls under the details, e.g. the freelancer's answer to the task */
export type TaskCardProps = { task: DeskAssignment; freelancerId: string; footer?: ReactNode };

export function TaskCard({ task, freelancerId, footer }: TaskCardProps) {
  const status = taskStatus(task, freelancerId);
  return (
    <AssignmentCardLayout
      className={styles.taskCard}
      title={task.title}
      category={task.category}
      status={{
        tone: status === 'in-progress' ? 'assigned' : status,
        label: taskStatusLabel(task, freelancerId),
      }}
      urgent={task.urgent}
      href={taskHref(task)}
      contact={[task.contact.name, task.contact.desk].filter(Boolean).join(' · ')}
      details={[
        { label: 'Location', value: task.location },
        { label: 'Compensation', value: taskCompensation(task) },
        { label: 'Deadline', value: task.deadline ? formatDeadline(task.deadline) : '—' },
        { label: 'Type / length', value: [task.type, task.length].filter(Boolean).join(' · ') },
      ]}
      footer={footer}
    />
  );
}
