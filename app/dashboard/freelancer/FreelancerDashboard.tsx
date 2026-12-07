'use client';
import { useState } from 'react';
import type { ReactNode } from 'react';
import type { DeskAssignment } from '../../types/dashboard.types';
import type { AssignmentResponse } from '../../types/assignments.types';
import type { Application } from '../../types/applications.types';
import {
  taskStatus,
  taskStatusLabel,
  taskHref,
  taskCompensation,
  isHiddenAssignment,
  FILTERS,
  type FeedFilter,
} from './freelancer.utils';
import { TaskCard, TaskSummary, ActiveAssignments, TaskResponse } from './components';
import { useAssignmentResponses } from '../../hooks/useAssignmentResponses';
import useLocalStorage from '../../hooks/useLocalStorage';
import SegmentedControl from '../components/SegmentedControl';
import AssignmentFilters from '../components/AssignmentFilters';
import AssignmentsTable, {
  ASSIGNMENT_VIEWS,
  type AssignmentColumn,
  type AssignmentView,
} from '../components/AssignmentsTable';
import {
  byDeadline,
  formatDeadline,
  formatDeskDate,
  DEFAULT_ASSIGNMENT_SORT,
  searchAssignments,
  type AssignmentFilterField,
  type AssignmentSort,
} from '../../utils/dashboard.utils';
import type { FilterCondition, FilterMatch } from '../../utils/filter.utils';
import styles from './freelancer.module.css';
import dashboardStyles from '../dashboard.module.css';

export type FreelancerDashboardProps = {
  assignments: DeskAssignment[];
  /** the applications this freelancer already sent, by assignment id */
  applications?: Record<string, Application>;
  freelancerId: string;
  dateLabel?: string;
  children?: ReactNode;
};

const ANSWER_LABEL: Record<AssignmentResponse['kind'], string> = {
  interested: 'Interested',
  negotiating: 'Negotiating',
  declined: 'Declined',
};

/** The freelancer's table: where and what it pays in place of the editor's candidates and assignee */
function feedColumns(
  freelancerId: string,
  applications: Record<string, Application>,
  answer: (task: DeskAssignment) => AssignmentResponse | undefined
): AssignmentColumn[] {
  return [
    { header: 'Category', cell: (task) => task.category || '—' },
    { header: 'Status', cell: (task) => taskStatusLabel(task, freelancerId) },
    { header: 'Location', cell: (task) => task.location || '—' },
    { header: 'Compensation', cell: taskCompensation },
    { header: 'Deadline', cell: (task) => (task.deadline ? formatDeadline(task.deadline) : '—') },
    {
      header: 'Your answer',
      cell: (task) => {
        if (applications[task.id]) return 'Applied';
        const kind = answer(task)?.kind;
        return kind ? ANSWER_LABEL[kind] : '—';
      },
    },
  ];
}

export default function FreelancerDashboard({
  assignments,
  applications = {},
  freelancerId,
  dateLabel = formatDeskDate(new Date()),
  children,
}: FreelancerDashboardProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FeedFilter>('all');
  const [conditions, setConditions] = useState<FilterCondition<AssignmentFilterField>[]>([]);
  const [match, setMatch] = useState<FilterMatch>('all');
  // relevance is the default: the newest post first, or the closest match once someone searches
  const [sort, setSort] = useState<AssignmentSort>(DEFAULT_ASSIGNMENT_SORT);
  const { responses, loading, error, respond, withdraw } = useAssignmentResponses();
  // the same comfort / table switch as the editor desk, remembered separately so each side keeps its own
  const [view, setView] = useLocalStorage<AssignmentView>('feed-assignment-view', 'comfort');
  // An invitation or assignment for another freelancer must not become a personal task.
  const relevant = assignments.filter(
    (task) =>
      task.status === 'open' ||
      (task.status === 'invited' && task.invitedIds?.includes(freelancerId)) ||
      (task.status === 'assigned' && task.assignedToId === freelancerId)
  );
  const categories = [...new Set(relevant.map((task) => task.category))].sort();
  const locations = [...new Set(relevant.map((task) => task.location))].sort();

  // Declining an invitation hides it; the Hidden filter is the only place those cards appear.
  const isHidden = (task: DeskAssignment) => isHiddenAssignment(task, freelancerId, responses[task.id]);
  const hiddenTasks = relevant.filter(isHidden);
  const feedTasks = relevant.filter((task) => !isHidden(task));
  /** A decline the editor's edit has outgrown no longer counts, so the card starts fresh */
  const answerFor = (task: DeskAssignment) => {
    const response = responses[task.id];
    return response?.kind === 'declined' && !isHidden(task) ? undefined : response;
  };

  const active = feedTasks
    .filter((task) => task.status === 'assigned' && task.assignedToId === freelancerId)
    .sort(byDeadline);
  // relevance leads with the closest match; a search tie (or no search yet) keeps the newest post first, as the
  // feed arrives, the same as the editor desk
  const pool = filter === 'hidden' ? hiddenTasks : feedTasks;
  const matching = searchAssignments(
    filter === 'hidden' ? pool : pool.filter((task) => filter === 'all' || taskStatus(task, freelancerId) === filter),
    { query, conditions, match, sort }
  );

  const showStatus = (status: FeedFilter) => {
    setFilter(status);
    setQuery('');
    setConditions([]);
    setMatch('all');
  };

  return (
    <>
      {/* laid out like the editor desk: status bar, then your work on the left and the feed on the right */}
      <div className={dashboardStyles.statusBar}>
        <div className={dashboardStyles.statusLead}>
          <p>
            <strong>{dateLabel}</strong>
          </p>
        </div>
        <TaskSummary
          openCount={feedTasks.filter((task) => taskStatus(task, freelancerId) === 'open').length}
          invitedCount={feedTasks.filter((task) => taskStatus(task, freelancerId) === 'invited').length}
          activeCount={active.length}
          onSelect={showStatus}
        />
      </div>
      <div className={dashboardStyles.columns}>
        <div className={styles.side}>
          {children}
          <ActiveAssignments active={active} freelancerId={freelancerId} />
        </div>
        <section id="task-feed" tabIndex={-1} aria-label="Task feed" className={styles.feed}>
          <div className={dashboardStyles.sectionHead}>
            <h2 id="feed-heading" className={dashboardStyles.sectionTitle}>
              Available assignments
            </h2>
            <div className={dashboardStyles.sectionControls}>
              <SegmentedControl label="Assignment layout" options={ASSIGNMENT_VIEWS} value={view} onChange={setView} />
              <SegmentedControl
                label="Filter assignments"
                options={FILTERS}
                value={filter}
                onChange={(value) => {
                  setFilter(value);
                }}
              />
            </div>
          </div>
          <AssignmentFilters
            query={query}
            statusFiltered={filter !== 'all'}
            conditions={conditions}
            match={match}
            sort={sort}
            categories={categories}
            resultsLabel={
              matching.length
                ? `Showing ${matching.length} of ${pool.length} ${filter === 'hidden' ? 'hidden ' : ''}assignments`
                : filter === 'hidden' && hiddenTasks.length === 0
                  ? 'No hidden assignments. Declining an invitation hides it here.'
                  : relevant.length === 0
                    ? 'No open assignments yet. New work shows up here as editors post it.'
                    : 'No matching tasks. Try changing or clearing your filters.'
            }
            locations={locations}
            onQueryChange={(value) => {
              setQuery(value);
            }}
            onConditionsChange={(next, nextMatch) => {
              setConditions(next);
              setMatch(nextMatch);
            }}
            onSortChange={setSort}
            onClear={() => showStatus('all')}
          />
          {error && (
            <p role="alert" className={styles.emptyState}>
              {error}
            </p>
          )}
          {view === 'table' ? (
            matching.length > 0 && (
              // a row opens the drawer, where the freelancer answers, so the table only shows their answer
              <AssignmentsTable
                assignments={matching}
                columns={feedColumns(freelancerId, applications, answerFor)}
                hrefOf={taskHref}
              />
            )
          ) : (
            <ul className={styles.grid}>
              {matching.map((task) => (
                <li key={task.id}>
                  <TaskCard
                    task={task}
                    freelancerId={freelancerId}
                    footer={
                      // work already assigned to this freelancer needs no answer
                      !loading && taskStatus(task, freelancerId) !== 'in-progress' ? (
                        <TaskResponse
                          assignment={{ ...task, compensation: task.compensation ?? '' }}
                          application={applications[task.id]}
                          response={answerFor(task)}
                          hidden={isHidden(task)}
                          canDecline={taskStatus(task, freelancerId) === 'invited'}
                          respond={(input) => respond(task.id, input)}
                          withdraw={() => withdraw(task.id)}
                        />
                      ) : undefined
                    }
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
