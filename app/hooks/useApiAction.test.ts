import { act, renderHook, screen } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { ToastProvider } from '../components/Toast/ToastProvider';
import { useApiAction } from './useApiAction';

const wrapper = ({ children }: { children: ReactNode }) => createElement(ToastProvider, null, children);

describe('useApiAction', () => {
  let consoleError: jest.SpyInstance;

  beforeEach(() => {
    consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => consoleError.mockRestore());

  it('starts idle and returns what the action resolves to', async () => {
    const { result } = renderHook(() => useApiAction<string>(), { wrapper });
    expect(result.current.busyId).toBeNull();
    expect(result.current.busy).toBe(false);

    let value: string | undefined;
    await act(async () => {
      value = await result.current.run('row-1', async () => 'saved', 'Could not save.', 'Could not save it.');
    });

    expect(value).toBe('saved');
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('marks the row busy while the action runs', async () => {
    const { result } = renderHook(() => useApiAction<void>(), { wrapper });

    let finish!: () => void;
    const pending = new Promise<void>((resolve) => {
      finish = resolve;
    });

    let running!: Promise<void | undefined>;
    act(() => {
      running = result.current.run('row-1', () => pending, 'Could not save.', 'Could not save it.');
    });

    expect(result.current.busyId).toBe('row-1');
    expect(result.current.busy).toBe(true);

    await act(async () => {
      finish();
      await running;
    });

    expect(result.current.busyId).toBeNull();
    expect(result.current.busy).toBe(false);
  });

  it('reports a rejection as a toast and resolves undefined', async () => {
    const { result } = renderHook(() => useApiAction<void>(), { wrapper });
    const error = new Error('network down');

    let value: unknown = 'unset';
    await act(async () => {
      value = await result.current.run(
        'row-1',
        () => Promise.reject(error),
        'Could not save them right now.',
        'Could not save the freelancer to the roster.'
      );
    });

    expect(value).toBeUndefined();
    expect(consoleError).toHaveBeenCalledWith('Could not save the freelancer to the roster.', error);
    expect(screen.getByRole('status')).toHaveTextContent('Could not save them right now.');
    // a failure must not leave the row stuck as busy
    expect(result.current.busyId).toBeNull();
  });
});
