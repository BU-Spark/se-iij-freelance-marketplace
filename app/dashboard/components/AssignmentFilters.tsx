import { FilterBuilder } from '../../components';
import type { FilterCondition, FilterFieldOption, FilterMatch } from '../../utils/filter.utils';
import {
  ASSIGNMENT_SORTS,
  DEFAULT_ASSIGNMENT_SORT,
  type AssignmentFilterField,
  type AssignmentSort,
} from '../../utils/dashboard.utils';
// the editor's Find talent filter panel, so every list in the app filters the same way
import styles from '../roster/roster.module.css';

const FIELDS: FilterFieldOption<AssignmentFilterField>[] = [
  { value: 'category', label: 'Category' },
  { value: 'location', label: 'Location' },
];

export type AssignmentFiltersProps = {
  query: string;
  /** a status tab other than All is picked, so Clear filters counts it too */
  statusFiltered: boolean;
  conditions: FilterCondition<AssignmentFilterField>[];
  match: FilterMatch;
  sort: AssignmentSort;
  categories: string[];
  locations: string[];
  /** "Showing 3 of 8 assignments", or why nothing shows */
  resultsLabel: string;
  /** what the search box looks through, e.g. "Title, category, place or editor" */
  placeholder?: string;
  onQueryChange: (value: string) => void;
  onConditionsChange: (conditions: FilterCondition<AssignmentFilterField>[], match: FilterMatch) => void;
  onSortChange: (value: AssignmentSort) => void;
  onClear: () => void;
};

/** Search, sort and category/location filters over a list of assignments: the editor desk and the freelancer feed */
export default function AssignmentFilters({
  query,
  statusFiltered,
  conditions,
  match,
  sort,
  categories,
  locations,
  resultsLabel,
  placeholder = 'Title, category, place or editor',
  onQueryChange,
  onConditionsChange,
  onSortChange,
  onClear,
}: AssignmentFiltersProps) {
  const activeFilters = (query.trim() ? 1 : 0) + (statusFiltered ? 1 : 0) + conditions.length;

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
            placeholder={placeholder}
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
          />
        </label>
        <label className={styles.filterField}>
          Sort by
          <select
            value={sort}
            // relevance is the default, so it reads like the unpicked placeholder
            data-default={sort === DEFAULT_ASSIGNMENT_SORT || undefined}
            onChange={(event) => onSortChange(event.target.value as AssignmentSort)}
          >
            {ASSIGNMENT_SORTS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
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

      {/* no chips here, so the count leads the row and Clear sits at the far end */}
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
