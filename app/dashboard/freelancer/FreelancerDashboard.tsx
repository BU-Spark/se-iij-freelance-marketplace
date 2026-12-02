'use client';
import { useState } from 'react';
import type { ReactNode } from 'react';
import type { DeskAssignment } from '../../types/dashboard.types';
import { taskStatus, FILTERS, type FeedFilter, type FeedSort } from './freelancer.utils';
import { TaskCard, TaskSummary, ActiveAssignments, TaskFilters, TaskResponse } from './components';
import type { TaskFilterField } from './components';
import { useAssignmentResponses } from '../../hooks/useAssignmentResponses';
import SegmentedControl from '../components/SegmentedControl';
import { assignmentRelevanceFields, formatDeskDate } from '../../utils/dashboard.utils';
import { conditionsMatch, type FilterCondition, type FilterMatch } from '../../utils/filter.utils';
import { rankBy } from '../../utils/relevance.utils';
import styles from './freelancer.module.css';
import dashboardStyles from '../dashboard.module.css';

export type FreelancerDashboardProps = {
  assignments: DeskAssignment[];
  freelancerId: string;
  dateLabel?: string;
  children?: ReactNode;
};

const byDeadline = (a: DeskAssignment, b: DeskAssignment) =>
  (a.deadline?.getTime() ?? Number.MAX_SAFE_INTEGER) - (b.deadline?.getTime() ?? Number.MAX_SAFE_INTEGER);

export default function FreelancerDashboard({
  assignments,
  freelancerId,
  dateLabel = formatDeskDate(new Date()),
  children,
}: FreelancerDashboardProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FeedFilter>('all');
  const [conditions, setConditions] = useState<FilterCondition<TaskFilterField>[]>([]);
  const [match, setMatch] = useState<FilterMatch>('all');
  // relevance is the default, so a search still leads with the closest match as it always has
  const [sort, setSort] = useState<FeedSort>('relevance');
  const { responses, loading, error, respond, withdraw } = useAssignmentResponses();
  // An invitation or assignment for another freelancer must not become a personal task.
  const relevant = assignments.filter(
    (task) =>
      task.status === 'open' ||
      (task.status === 'invited' && task.invitedIds?.includes(freelancerId)) ||
      (task.status === 'assigned' && task.assignedToId === freelancerId)
  );
  const categories = [...new Set(relevant.map((task) => task.category))].sort();
  const locations = [...new Set(relevant.map((task) => task.location))].sort();
  const active = relevant
    .filter((task) => task.status === 'assigned' && task.assignedToId === freelancerId)
    .sort(byDeadline);
  const normalizedQuery = query.trim().toLowerCase();
  // relevance leads with the closest match (a search tie goes to the task due soonest); Deadline
  // ignores the search for ordering, so the due-soonest task stays first while you narrow the list
  const matching = rankBy(
    relevant.filter(
      (task) =>
        (filter === 'all' || taskStatus(task, freelancerId) === filter) &&
        conditionsMatch(conditions, match, (condition) =>
          condition.field === 'category' ? task.category === condition.value : task.location === condition.value
        ) &&
        [task.title, task.category, task.type, task.location, task.contact.name, task.contact.desk].some((value) =>
          value?.toLowerCase().includes(normalizedQuery)
        )
    ),
    sort === 'relevance' ? normalizedQuery : '',
    assignmentRelevanceFields,
    byDeadline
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
          openCount={relevant.filter((task) => taskStatus(task, freelancerId) === 'open').length}
          invitedCount={relevant.filter((task) => taskStatus(task, freelancerId) === 'invited').length}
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
            <SegmentedControl
              label="Filter assignments"
              options={FILTERS}
              value={filter}
              onChange={(value) => {
                setFilter(value);
              }}
            />
          </div>
          <TaskFilters
            query={query}
            filter={filter}
            conditions={conditions}
            match={match}
            sort={sort}
            categories={categories}
            resultsLabel={
              matching.length
                ? `Showing ${matching.length} of ${relevant.length} assignments`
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
                        title={task.title}
                        response={responses[task.id]}
                        respond={(input) => respond(task.id, input)}
                        withdraw={() => withdraw(task.id)}
                      />
                    ) : undefined
                  }
                />
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
