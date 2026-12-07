import type { ReactNode } from 'react';
import type { DeskAssignment } from '../../../types/dashboard.types';
import DeskAssignmentCard from '../../../components/AssignmentCard/DeskAssignmentCard';
import { taskStatus, taskStatusLabel, taskHref } from '../freelancer.utils';

/** `footer` holds controls under the details, e.g. the freelancer's answer to the task */
export type TaskCardProps = { task: DeskAssignment; freelancerId: string; footer?: ReactNode };

export function TaskCard({ task, freelancerId, footer }: TaskCardProps) {
  const status = taskStatus(task, freelancerId);
  return (
    <DeskAssignmentCard
      assignment={task}
      status={{
        tone: status === 'in-progress' ? 'assigned' : status,
        label: taskStatusLabel(task, freelancerId),
      }}
      href={taskHref(task)}
      footer={footer}
    />
  );
}
