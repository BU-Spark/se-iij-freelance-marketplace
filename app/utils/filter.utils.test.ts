import { conditionsMatch, type FilterCondition } from './filter.utils';

type Field = 'beat' | 'location';

const beat = (operator: 'is' | 'isNot', value: string): FilterCondition<Field> => ({
  field: 'beat',
  operator,
  value,
});

/** A person whose beats and city are checked the way the roster checks them */
const person = (beats: string[], city: string) => (condition: FilterCondition<Field>) =>
  condition.field === 'beat' ? beats.includes(condition.value) : city === condition.value;

describe('conditionsMatch', () => {
  it('matches everything when nothing is built', () => {
    expect(conditionsMatch([], 'all', () => false)).toBe(true);
  });

  it('requires every condition with "all" and only one with "any"', () => {
    const conditions = [beat('is', 'Housing'), beat('is', 'Politics')];
    const holds = person(['Housing'], 'Leeds, UK');

    expect(conditionsMatch(conditions, 'all', holds)).toBe(false);
    expect(conditionsMatch(conditions, 'any', holds)).toBe(true);
  });

  it('inverts "is not"', () => {
    const holds = person(['Housing'], 'Leeds, UK');

    expect(conditionsMatch([beat('isNot', 'Politics')], 'all', holds)).toBe(true);
    expect(conditionsMatch([beat('isNot', 'Housing')], 'all', holds)).toBe(false);
    // a person with no beats at all still satisfies "is not X"
    expect(conditionsMatch([beat('isNot', 'Politics')], 'all', person([], 'Dakar'))).toBe(true);
  });

  it('judges each field through the same holds rule', () => {
    const conditions: FilterCondition<Field>[] = [
      { field: 'beat', operator: 'is', value: 'Housing' },
      { field: 'location', operator: 'is', value: 'Dakar' },
    ];

    expect(conditionsMatch(conditions, 'all', person(['Housing'], 'Dakar'))).toBe(true);
    expect(conditionsMatch(conditions, 'all', person(['Housing'], 'Leeds, UK'))).toBe(false);
  });
});
