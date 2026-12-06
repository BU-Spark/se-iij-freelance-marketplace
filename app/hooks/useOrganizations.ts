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

/**
 * The newsrooms a person can pick: the pages posted through organization signup, then the
 * built-in sample desks. A failed read leaves the samples in place so the picker keeps working.
 */
export function useOrganizations(): OrganizationOptions {
  const [orgs, setOrgs] = useState<OrgOption[]>(DEFAULT_ORGS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const response = await fetch('/api/organizations');
        if (!response.ok) return;

        const body: unknown = await response.json();
        if (!body || typeof body !== 'object' || !('organizations' in body) || !Array.isArray(body.organizations))
          return;

        const posted = body.organizations.filter(isOrgOption);
        if (cancelled) return;

        setOrgs((current) => {
          const merged = new Map<string, OrgOption>(posted.map((org) => [org.id, org]));
          for (const org of current) if (!merged.has(org.id)) merged.set(org.id, org);
          return [...merged.values()];
        });
      } catch {
        // leave the built-in list in place
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, []);

  return { orgs, loading };
}
