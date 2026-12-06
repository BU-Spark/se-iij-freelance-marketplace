import type { Organization } from '../../../types/organization.types';

/** Who a newsroom takes work from: freelancers near it, anywhere in the US, or anywhere at all */
export type OrgReach = 'local' | 'us' | 'global';

export const REACH_LABEL: Record<OrgReach, string> = {
  local: 'Local',
  us: 'US only',
  global: 'Global',
};

/** The longer wording for the drawer, where there is room to say what the label means */
export const REACH_DETAIL: Record<OrgReach, string> = {
  local: 'Local: for freelancers in or near the city',
  us: 'US only: open to freelancers anywhere in the US',
  global: 'Global: open to freelancers anywhere',
};

/** What a freelancer needs to know about a newsroom before pitching it */
export type OrgProfile = Pick<Organization, 'id' | 'name' | 'city' | 'bio'> & {
  tagline: string;
  reach: OrgReach;
  beats: string[];
  openAssignments: number;
  rate: string;
  website: string;
  /* organization signup does not ask for these yet, so a new newsroom's page leaves them out */
  founded?: string;
  staffSize?: string;
  cadence?: string;
  coverage?: string[];
  paymentTerms?: string;
};
