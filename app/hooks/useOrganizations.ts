'use client';

import { useEffect, useState } from 'react';
import { DEFAULT_ORGS } from '../onboarding/constants';
import type { OrgOption } from '../types/onboarding.types';

export type OrganizationOptions = {
  orgs: OrgOption[];
  /** true until the posted pages have been read */
  loading: boolean;
};

/** One row from GET /api/organizations, narrowed so a malformed body cannot reach a picker */
const isOrgOption = (value: unknown): value is OrgOption => {
  if (!value || typeof value !== 'object') return false;
  const org = value as Record<string, unknown>;
  return typeof org.id === 'string' && typeof org.name === 'string' && typeof org.city === 'string';
};

/** The posted pages, then the built-in sample desks, without listing a newsroom twice */
const withSamples = (posted: OrgOption[]): OrgOption[] => {
  const merged = new Map<string, OrgOption>(posted.map((org) => [org.id, org]));
  for (const org of DEFAULT_ORGS) if (!merged.has(org.id)) merged.set(org.id, org);
  return [...merged.values()];
};

/**
 * The newsrooms a person can pick: the pages posted through organization signup, then the
 * built-in sample desks.
 *
 * Nothing is offered until the posted pages have been read — leading with the sample desks
 * would flash mock newsrooms, and a wrong selection, under someone who has a real one. When the
 * read fails the samples take over so the picker keeps working.
 */
export function useOrganizations(): OrganizationOptions {
  const [orgs, setOrgs] = useState<OrgOption[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      let next = DEFAULT_ORGS;

      try {
        const response = await fetch('/api/organizations');
        if (response.ok) {
          const body: unknown = await response.json();
          if (body && typeof body === 'object' && 'organizations' in body && Array.isArray(body.organizations)) {
            next = withSamples(body.organizations.filter(isOrgOption));
          }
        }
      } catch {
        // keep the built-in list
      }

      if (cancelled) return;
      setOrgs(next);
      setLoading(false);
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, []);

  return { orgs, loading };
}
