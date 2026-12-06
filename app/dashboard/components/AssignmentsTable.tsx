'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { SegmentOption } from './SegmentedControl';
import type { AssignmentStatus, DeskAssignment } from '../../types/dashboard.types';
import { formatDeadline } from '../../utils/dashboard.utils';
import { organizationName } from '../../utils/organization.utils';
import styles from '../dashboard.module.css';

/** comfort = the cards; table = one dense row each. The editor desk and the freelancer feed both offer it. */
export type AssignmentView = 'comfort' | 'table';

export const ASSIGNMENT_VIEWS: SegmentOption<AssignmentView>[] = [
  { value: 'comfort', label: 'comfort' },
  { value: 'table', label: 'table' },
];

/** One column after the title: its heading, and what each row shows under it */
export type AssignmentColumn = { header: string; cell: (assignment: DeskAssignment) => ReactNode };

const STATUS_LABEL: Record<AssignmentStatus, string> = {
  open: 'Open',
  invited: 'Invited',
  assigned: 'Assigned',
  closed: 'Closed',
};

type AssignmentsTableProps = {
  assignments: DeskAssignment[];
  /** the columns after the title; omit for the editor's (category, status, deadline, candidates, assignee) */
  columns?: AssignmentColumn[];
  /** where each row leads; omit to use the assignment's own link, return undefined for a row that opens nothing */
  hrefOf?: (assignment: DeskAssignment) => string | undefined;
  /** the freelancer each assignment is assigned to, by member id; omit when there is no roster to hand */
  assignedName?: (id?: string) => string | undefined;
  /** if given, rows offer the same Review candidates popup the cards do */
  onReview?: (assignmentId: string) => void;
  /** show who posted each assignment; the desk is only your own posts, the organization page is not */
  showCreator?: boolean;
};

/** The editor's columns: who is interested and who has the work */
function editorColumns(assignedName: (id?: string) => string | undefined, showCreator: boolean): AssignmentColumn[] {
  return [
    { header: 'Category', cell: (a) => a.category || '—' },
    ...(showCreator ? [{ header: 'Created by', cell: (a: DeskAssignment) => a.createdByName ?? '—' }] : []),
    { header: 'Status', cell: (a) => STATUS_LABEL[a.status] },
    { header: 'Deadline', cell: (a) => (a.deadline ? formatDeadline(a.deadline) : '—') },
    {
      header: 'Candidates',
      cell: (a) =>
        a.status === 'assigned' || a.status === 'closed'
          ? '—'
          : `${a.interestedIds.length} interested${a.invitedIds?.length ? ` · ${a.invitedIds.length} invited` : ''}`,
    },
    { header: 'Assigned to', cell: (a) => assignedName(a.assignedToId) ?? '—' },
  ];
}

/**
 * The dense view: one row per assignment so a long list fits on screen and the columns line up.
 * The whole row opens the assignment drawer (the title is a link for keyboard and new-tab use),
 * and an arrow marks that the row is the way in.
 */
export default function AssignmentsTable({
  assignments,
  columns,
  hrefOf = (a) => a.href,
  assignedName = () => undefined,
  onReview,
  showCreator = false,
}: AssignmentsTableProps) {
  const router = useRouter();
  const shown = columns ?? editorColumns(assignedName, showCreator);

  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        {/* the column heading already says "Assignments"; the caption only names the table for screen readers */}
        <caption className={styles.srOnly}>Assignments</caption>
        <thead>
          <tr>
            <th scope="col">Assignment</th>
            {shown.map((column) => (
              <th key={column.header} scope="col">
                {column.header}
              </th>
            ))}
            <th scope="col">
              <span className={styles.srOnly}>Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {assignments.map((a) => {
            const href = hrefOf(a);
            const organization = a.organizationName ?? organizationName(a.organizationId);
            const canReview =
              onReview &&
              a.status !== 'assigned' &&
              a.status !== 'closed' &&
              (a.interestedIds.length > 0 || (a.invitedIds?.length ?? 0) > 0);

            return (
              <tr
                key={a.id}
                className={href ? styles.clickableRow : undefined}
                onClick={() => href && router.push(href, { scroll: false })}
              >
                <th scope="row" className={styles.tableTitle}>
                  {href ? (
                    <Link href={href} scroll={false}>
                      {a.title}
                    </Link>
                  ) : (
                    a.title
                  )}
                  {organization && <span className={styles.tableSub}>{organization}</span>}
                </th>
                {shown.map((column) => (
                  <td key={column.header} data-label={column.header}>
                    {column.cell(a)}
                  </td>
                ))}
                <td className={styles.tableAction}>
                  <span className={styles.tableActions}>
                    {canReview && (
                      <button
                        type="button"
                        className={styles.tableReview}
                        onClick={(event) => {
                          // the row itself opens the assignment, so the button must not
                          event.stopPropagation();
                          onReview(a.id);
                        }}
                      >
                        Review
                      </button>
                    )}
                    {href && (
                      <span className={styles.rowArrow} aria-hidden="true">
                        ›
                      </span>
                    )}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
