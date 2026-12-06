import type { OrgProfile } from './constants';

/* Fictional newsrooms for the Organizations tests; the page itself lists only posted ones */
export const TEST_ORGANIZATIONS: Required<OrgProfile>[] = [
  {
    id: 'org-1',
    name: 'Harbor Desk',
    city: 'Boston, MA',
    reach: 'local',
    tagline: 'Schools, housing and transit across Greater Boston',
    beats: ['Education', 'Housing'],
    openAssignments: 2,
    rate: '$350–$900 / story',
    founded: 'Founded 2015',
    staffSize: '14 staff',
    cadence: 'Daily online',
    website: 'harbordesk.example',
    bio: 'Harbor Desk covers the decisions that shape daily life in Greater Boston.',
    coverage: ['School committees', 'Zoning and rents'],
    paymentTerms: 'Paid within 21 days of publication. Kill fee of 25%.',
  },
  {
    id: 'org-2',
    name: 'Crosswind Weekly',
    city: 'Berlin, Germany',
    reach: 'global',
    tagline: 'Narrative features and reported essays from across Europe',
    beats: ['Culture', 'Immigration'],
    openAssignments: 1,
    rate: '€0.50–€0.70 / word',
    founded: 'Founded 2009',
    staffSize: '22 staff',
    cadence: 'Weekly digital edition',
    website: 'crosswindweekly.example',
    bio: 'Crosswind Weekly publishes deeply reported features from across Europe in English.',
    coverage: ['Migration and asylum policy', 'Cities, arts and ideas'],
    paymentTerms: '50% on acceptance, 50% on publication.',
  },
];
