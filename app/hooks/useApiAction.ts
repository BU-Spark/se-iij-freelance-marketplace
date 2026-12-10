'use client';

import { useState } from 'react';
import { useToast } from '../components/Toast/ToastProvider';

/**
 * Runs one API action at a time. The busy id lets a list disable just the row being changed, and a
 * failure is reported as a toast rather than silently doing nothing.
 */
export function useApiAction<T>() {
  const { showToast } = useToast();
  /** the id of the row with a request in flight, or null */
  const [busyId, setBusyId] = useState<string | null>(null);

  const run = async (
    id: string,
    action: () => Promise<T>,
    failure: string,
    logMessage: string
  ): Promise<T | undefined> => {
    setBusyId(id);
    try {
      return await action();
    } catch (error) {
      console.error(logMessage, error);
      showToast(failure, 'error');
      return undefined;
    } finally {
      setBusyId(null);
    }
  };

  return { run, busyId, busy: busyId !== null };
}
