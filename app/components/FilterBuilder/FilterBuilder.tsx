'use client';

import type { FilterCondition, FilterFieldOption, FilterMatch, FilterOperator } from '../../utils/filter.utils';
import styles from './FilterBuilder.module.css';

const OPERATORS: { value: FilterOperator; label: string }[] = [
  { value: 'is', label: 'is' },
  { value: 'isNot', label: 'is not' },
];

const MATCHES: { value: FilterMatch; label: string }[] = [
  { value: 'all', label: 'Match all' },
  { value: 'any', label: 'Match any' },
];

export type FilterBuilderProps<Field extends string> = {
  /** names the builder for assistive tech, e.g. "Filter your roster" */
  label: string;
  fields: FilterFieldOption<Field>[];
  /** the values a field can take; an empty list disables that field */
  valuesFor: (field: Field) => string[];
  conditions: FilterCondition<Field>[];
  match: FilterMatch;
  onChange: (conditions: FilterCondition<Field>[], match: FilterMatch) => void;
  /** shown until the first condition is added */
  hint?: string;
};

/**
 * Compose field/operator/value conditions and choose whether every one has to hold (AND) or just one
 * (OR). The owner keeps the conditions — in the URL on Find talent, in state on the other lists.
 */
export default function FilterBuilder<Field extends string>({
  label,
  fields,
  valuesFor,
  conditions,
  match,
  onChange,
  hint = 'No filters yet — add one to narrow the list.',
}: FilterBuilderProps<Field>) {
  const canAdd = fields.some((field) => valuesFor(field.value).length > 0);

  /** Start a new row on a field that is not used yet, so each pick narrows the list straight away */
  const add = () => {
    const field =
      fields.find(({ value }) => valuesFor(value).length > 0 && !conditions.some((c) => c.field === value))?.value ??
      fields.find(({ value }) => valuesFor(value).length > 0)?.value;
    if (!field) return;

    onChange([...conditions, { field, operator: 'is', value: valuesFor(field)[0] }], match);
  };

  // the old value belongs to the old field, so a new field starts on its own first option
  const changeField = (index: number, field: Field) =>
    onChange(
      conditions.map((condition, i) =>
        i === index ? { field, operator: condition.operator, value: valuesFor(field)[0] ?? condition.value } : condition
      ),
      match
    );

  const changeOperator = (index: number, operator: FilterOperator) =>
    onChange(
      conditions.map((condition, i) => (i === index ? { ...condition, operator } : condition)),
      match
    );

  const changeValue = (index: number, value: string) =>
    onChange(
      conditions.map((condition, i) => (i === index ? { ...condition, value } : condition)),
      match
    );

  const remove = (index: number) =>
    onChange(
      conditions.filter((_, i) => i !== index),
      match
    );

  return (
    <div className={styles.builder} role="group" aria-label={label}>
      {conditions.length === 0 ? (
        <p className={styles.hint}>{hint}</p>
      ) : (
        <ol className={styles.conditionList}>
          {conditions.map((condition, index) => (
            <li key={index} className={styles.conditionRow}>
              <select
                className={styles.select}
                aria-label={`Filter ${index + 1} field`}
                value={condition.field}
                onChange={(event) => changeField(index, event.target.value as Field)}
              >
                {fields.map((field) => (
                  <option key={field.value} value={field.value} disabled={valuesFor(field.value).length === 0}>
                    {field.label}
                  </option>
                ))}
              </select>
              <select
                className={styles.select}
                aria-label={`Filter ${index + 1} condition`}
                value={condition.operator}
                onChange={(event) => changeOperator(index, event.target.value as FilterOperator)}
              >
                {OPERATORS.map((operator) => (
                  <option key={operator.value} value={operator.value}>
                    {operator.label}
                  </option>
                ))}
              </select>
              <select
                className={`${styles.select} ${styles.value}`}
                aria-label={`Filter ${index + 1} value`}
                value={condition.value}
                onChange={(event) => changeValue(index, event.target.value)}
              >
                {[...new Set([condition.value, ...valuesFor(condition.field)])].filter(Boolean).map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className={styles.remove}
                aria-label={`Remove filter ${index + 1}`}
                onClick={() => remove(index)}
              >
                ×
              </button>
            </li>
          ))}
        </ol>
      )}

      <div className={styles.actions}>
        <button type="button" className={styles.add} onClick={add} disabled={!canAdd}>
          + Add filter
        </button>

        {(conditions.length > 1 || match === 'any') && (
          <div className={styles.matchToggle} role="group" aria-label="Match conditions">
            {MATCHES.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={match === option.value}
                className={`${styles.match} ${match === option.value ? styles.matchOn : ''}`}
                onClick={() => onChange(conditions, option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
