import { FilterBuilder } from '../../../components';
import type { FilterCondition, FilterFieldOption, FilterMatch } from '../../../utils/filter.utils';
import type { FeedFilter } from '../freelancer.utils';
// the editor's Find talent filter panel, so both sides of the app filter the same way
import styles from '../../roster/roster.module.css';

export type TaskFilterField = 'category' | 'location';

const FIELDS: FilterFieldOption<TaskFilterField>[] = [
  { value: 'category', label: 'Category' },
  { value: 'location', label: 'Location' },
];

export type TaskFiltersProps = {
  query: string;
  filter: FeedFilter;
  conditions: FilterCondition<TaskFilterField>[];
  match: FilterMatch;
  categories: string[];
  locations: string[];
  /** "Showing 3 of 8 assignments", or why nothing shows */
  resultsLabel: string;
  onQueryChange: (value: string) => void;
  onConditionsChange: (conditions: FilterCondition<TaskFilterField>[], match: FilterMatch) => void;
  onClear: () => void;
};

export function TaskFilters({
  query,
  filter,
  conditions,
  match,
  categories,
  locations,
  resultsLabel,
  onQueryChange,
  onConditionsChange,
  onClear,
}: TaskFiltersProps) {
  const activeFilters = (query.trim() ? 1 : 0) + (filter !== 'all' ? 1 : 0) + conditions.length;

  return (
    <section className={styles.panel} aria-label="Filter assignments by keyword, category and location">
      <form className={styles.filters} role="search" onSubmit={(event) => event.preventDefault()}>
        <label className={`${styles.filterField} ${styles.searchField}`}>
          Search
          <svg className={styles.searchIcon} width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" fill="none" />
            <path d="M20 20l-3.5-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <input
            type="search"
            placeholder="Title, category, place or editor"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
          />
        </label>
      </form>

      <FilterBuilder
        label="Assignment filters"
        fields={FIELDS}
        valuesFor={(field) => (field === 'category' ? categories : locations)}
        conditions={conditions}
        match={match}
        onChange={onConditionsChange}
      />

      {/* no chips on this side, so the count leads the row and Clear sits at the far end */}
      <div className={styles.toolbar}>
        <p className={styles.results} role="status">
          {resultsLabel}
        </p>
        {activeFilters > 0 && (
          <button type="button" className={styles.clearButton} onClick={onClear}>
            Clear filters ({activeFilters})
          </button>
        )}
      </div>
    </section>
  );
}
