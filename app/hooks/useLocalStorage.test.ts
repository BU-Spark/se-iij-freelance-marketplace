import { act, renderHook, waitFor } from '@testing-library/react';
import useLocalStorage from './useLocalStorage';

describe('useLocalStorage', () => {
  beforeEach(() => window.localStorage.clear());

  it('starts from the initial value, as the server does, then switches to the saved one', async () => {
    window.localStorage.setItem('view', JSON.stringify('table'));
    const seen: string[] = [];

    const { result } = renderHook(() => {
      const state = useLocalStorage('view', 'comfort');
      seen.push(state[0]);
      return state;
    });

    // the first render must match the server HTML, or React reports a hydration mismatch
    expect(seen[0]).toBe('comfort');
    await waitFor(() => expect(result.current[0]).toBe('table'));
    // reading the saved value must not overwrite it with the initial one
    expect(window.localStorage.getItem('view')).toBe(JSON.stringify('table'));
  });

  it('saves a new value', async () => {
    const { result } = renderHook(() => useLocalStorage('view', 'comfort'));

    act(() => result.current[1]('table'));

    await waitFor(() => expect(window.localStorage.getItem('view')).toBe(JSON.stringify('table')));
  });
});
