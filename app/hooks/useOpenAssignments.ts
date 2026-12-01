'use client';

import { useEffect, useState } from 'react';

/** Just enough of an assignment to name it in a picker */
export type AssignmentOption = { id: string; title: string };

const isOption = (value: unknown): value is AssignmentOption =>
  Boolean(value) &&
  typeof value === 'object' &&
  typeof (value as AssignmentOption).id === 'string' &&
  typeof (value as AssignmentOption).title === 'string';

/**
 * The open assignments a freelancer can point a pitch at, read from the same `GET /api/assignments`
 * the desk uses (for a freelancer it returns open assignments, newest first). A failed load leaves
 * the list empty and sets `error`, so the pitch can still be sent without an assignment.
 */
export function useOpenAssignments() {
  const [assignments, setAssignments] = useState<AssignmentOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const response = await fetch('/api/assignments', { cache: 'no-store' });
        if (!response.ok) throw new Error(`Assignments failed to load (${response.status}).`);
        const body = (await response.json()) as { items?: unknown };
        const items = Array.isArray(body.items) ? body.items.filter(isOption) : [];
        if (!cancelled) setAssignments(items.map(({ id, title }) => ({ id, title })));
      } catch (cause) {
        console.error('Failed to load open assignments.', cause);
        if (!cancelled) setError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  return { assignments, loading, error };
}
