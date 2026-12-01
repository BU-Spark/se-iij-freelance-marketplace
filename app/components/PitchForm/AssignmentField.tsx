import type { AssignmentOption } from '../../hooks/useOpenAssignments';
import styles from './PitchForm.module.css';

export type AssignmentFieldProps = {
  /** the chosen assignment id; '' means the pitch stands on its own */
  value: string;
  options: AssignmentOption[];
  onChange: (assignmentId: string) => void;
  loading?: boolean;
  /** true when the list could not be loaded */
  failed?: boolean;
};

/** Optional "this pitch is for that assignment" picker */
export function AssignmentField({ value, options, onChange, loading = false, failed = false }: AssignmentFieldProps) {
  // a saved draft can point at an assignment that is no longer in the open list; keep it selectable
  const missing = value && !options.some((option) => option.id === value);

  return (
    <div>
      <label>
        <span className={styles.label}>Related assignment (optional)</span>
        <select
          aria-label="Related assignment (optional)"
          value={value}
          disabled={loading}
          onChange={(event) => onChange(event.target.value)}
        >
          <option value="">{loading ? 'Loading assignments…' : 'None: a new story idea'}</option>
          {missing && <option value={value}>Previously selected assignment</option>}
          {options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.title}
            </option>
          ))}
        </select>
      </label>
      <p className={styles.hint}>
        {failed
          ? 'Open assignments could not be loaded. You can still send the pitch on its own.'
          : 'Link this pitch to an open assignment it responds to.'}
      </p>
    </div>
  );
}
