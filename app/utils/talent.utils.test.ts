import { conditionFromParam, conditionParam, talentFiltersFrom, talentQueryString } from './talent.utils';

describe('talentFiltersFrom', () => {
  it('reads the search box, the builder conditions and the chips from the URL', () => {
    expect(
      talentFiltersFrom({
        q: '  housing ',
        f: ['beat:is:Politics', 'location:is-not:Leeds, UK'],
        match: 'any',
        available: '1',
      })
    ).toEqual({
      q: 'housing',
      conditions: [
        { field: 'beat', operator: 'is', value: 'Politics' },
        { field: 'location', operator: 'isNot', value: 'Leeds, UK' },
      ],
      match: 'any',
      availableNow: true,
    });
  });

  it('treats missing or odd values as no filter', () => {
    expect(talentFiltersFrom({ available: 'yes', match: 'some' })).toEqual({
      q: '',
      conditions: [],
      match: 'all',
      availableNow: false,
    });
  });

  it('drops conditions it does not understand instead of failing the page', () => {
    const { conditions } = talentFiltersFrom({ f: ['beat:is:', 'nope:is:Politics', 'beat:like:Politics', 'beat:is'] });

    expect(conditions).toEqual([]);
  });

  it('still reads links made before the builder, one param per field', () => {
    const { conditions } = talentFiltersFrom({
      beat: ['Politics', 'Health'],
      medium: 'Audio',
      location: 'Leeds, UK',
    });

    expect(conditions).toEqual([
      { field: 'beat', operator: 'is', value: 'Politics' },
      { field: 'medium', operator: 'is', value: 'Audio' },
      { field: 'location', operator: 'is', value: 'Leeds, UK' },
    ]);
  });
});

describe('conditionParam', () => {
  it('writes a condition the reader splits back apart, even when the value holds a colon', () => {
    const condition = { field: 'location' as const, operator: 'is' as const, value: 'Washington, D.C.: downtown' };

    expect(conditionFromParam(conditionParam(condition))).toEqual(condition);
  });
});

describe('talentQueryString', () => {
  it('leaves empty filters out of the URL', () => {
    expect(talentQueryString({})).toBe('');
    expect(talentQueryString({ q: '  ', conditions: [] })).toBe('');
    expect(talentQueryString({ q: 'city hall', availableNow: true })).toBe('?q=city+hall&available=1');
  });

  it('writes each condition as its own param, and "all" is the default', () => {
    const query = talentQueryString({
      conditions: [
        { field: 'beat', operator: 'is', value: 'Politics' },
        { field: 'medium', operator: 'isNot', value: 'Audio' },
      ],
    });

    expect(query).toBe('?f=beat%3Ais%3APolitics&f=medium%3Ais-not%3AAudio');
    expect(talentQueryString({ conditions: [], match: 'any' })).toBe('?match=any');
  });

  it('skips a condition with no value', () => {
    expect(talentQueryString({ conditions: [{ field: 'beat', operator: 'is', value: '  ' }] })).toBe('');
  });

  it('round-trips through talentFiltersFrom', () => {
    const filters = {
      q: 'housing',
      conditions: [
        { field: 'beat' as const, operator: 'is' as const, value: 'Politics' },
        { field: 'location' as const, operator: 'isNot' as const, value: 'Leeds, UK' },
      ],
      match: 'any' as const,
      availableNow: true,
    };

    // the page hands over repeated params as arrays, which Object.fromEntries would collapse
    const parsed = new URLSearchParams(talentQueryString(filters));
    const params: Record<string, string | string[]> = {};
    for (const key of new Set(parsed.keys())) {
      const values = parsed.getAll(key);
      params[key] = values.length > 1 ? values : values[0];
    }

    expect(talentFiltersFrom(params)).toEqual(filters);
  });
});
