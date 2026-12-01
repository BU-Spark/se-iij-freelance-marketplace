/** How a condition compares a value with an item */
export type FilterOperator = 'is' | 'isNot';

/** Whether every condition has to hold (`all`, AND) or just one (`any`, OR) */
export type FilterMatch = 'all' | 'any';

/** One row of the filter builder, e.g. "Beat is Politics" */
export type FilterCondition<Field extends string = string> = {
  field: Field;
  operator: FilterOperator;
  value: string;
};

/** A field the builder offers, with the label it shows */
export type FilterFieldOption<Field extends string = string> = { value: Field; label: string };

/**
 * Whether the built conditions hold for one item. `holds` says whether an "is" condition matches it;
 * "is not" is the inverse, so every surface decides what a value means (a beat, a state, a category)
 * without repeating the AND/OR handling.
 */
export function conditionsMatch<Field extends string>(
  conditions: readonly FilterCondition<Field>[],
  match: FilterMatch,
  holds: (condition: FilterCondition<Field>) => boolean
): boolean {
  if (conditions.length === 0) return true;

  const test = (condition: FilterCondition<Field>) => {
    const hit = holds(condition);
    return condition.operator === 'isNot' ? !hit : hit;
  };

  return match === 'any' ? conditions.some(test) : conditions.every(test);
}
