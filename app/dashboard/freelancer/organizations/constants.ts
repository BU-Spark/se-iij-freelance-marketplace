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

/*
 * Temporary sample newsrooms, listed after the ones posted through organization signup.
 * All fictional. Their ids match the onboarding org picker (DEFAULT_ORGS).
 */
export const ORGANIZATIONS: Required<OrgProfile>[] = [
  {
    id: 'meridian',
    name: 'The Meridian Post',
    city: 'New York, NY',
    reach: 'local',
    tagline: 'City Hall, courts and accountability reporting for New Yorkers',
    beats: ['Politics', 'Government Accountability', 'Criminal Justice', 'Housing'],
    openAssignments: 3,
    rate: '$0.75–$1.25 / word',
    founded: 'Founded 1998',
    staffSize: '84 in newsroom',
    cadence: 'Daily online, print edition on Sundays',
    website: 'meridianpost.example',
    bio: 'The Meridian Post covers the five boroughs with a standing investigations team and dedicated City Hall, courts and housing desks. Freelancers contribute enterprise stories, neighborhood features and Sunday long reads.',
    coverage: [
      'City Council, agencies and the mayor’s office',
      'Housing court, evictions and tenant organizing',
      'Policing, jails and the district attorneys',
    ],
    paymentTerms:
      'Paid within 30 days of publication. Kill fee of 30% on assigned stories. Pre-approved expenses reimbursed with receipts.',
  },
  {
    id: 'crosswind',
    name: 'Crosswind Weekly',
    city: 'Berlin, Germany',
    reach: 'global',
    tagline: 'Narrative features and reported essays from across Europe',
    beats: ['Foreign Policy', 'Culture', 'Climate/Environment', 'Immigration'],
    openAssignments: 1,
    rate: '€0.50–€0.70 / word',
    founded: 'Founded 2009',
    staffSize: '22 staff, 60+ contributors',
    cadence: 'Weekly digital edition, quarterly print issue',
    website: 'crosswindweekly.example',
    bio: 'Crosswind Weekly publishes deeply reported features from across Europe in English. Editors look for narrative pitches with confirmed access, a clear reporting plan and a reason the story matters beyond one country.',
    coverage: [
      'Migration, borders and asylum policy',
      'The energy transition and who pays for it',
      'Cities, arts and ideas',
    ],
    paymentTerms:
      '50% on acceptance, 50% on publication. Kill fee of 25%. Travel budgets agreed in writing before reporting starts.',
  },
  {
    id: 'signal',
    name: 'Signal Room',
    city: 'Remote',
    reach: 'us',
    tagline: 'Nonprofit newsroom investigating technology and public life',
    beats: ['Tech', 'Health/Wellness', 'Science', 'Labor/Workers Rights'],
    openAssignments: 2,
    rate: '$600–$2,500 / story',
    founded: 'Founded 2017',
    staffSize: '18 staff, fully remote',
    cadence: 'Two newsletters a week, one major investigation a month',
    website: 'signalroom.example',
    bio: 'Signal Room is a reader-funded nonprofit reporting on how technology shapes health, work and civic life. Stories are free for other newsrooms to republish, and every investigation gets a dedicated editor and fact-checker.',
    coverage: [
      'Platform accountability and content moderation',
      'Health data, insurance and privacy',
      'Automated decisions in public services',
    ],
    paymentTerms:
      'Paid within 15 days of filing. Records fees and data costs covered. Kill fee of 50% after a first draft.',
  },
  {
    id: 'broadsheet',
    name: 'Broadsheet Pacific',
    city: 'Tokyo, Japan',
    reach: 'global',
    tagline: 'English-language news and analysis from across Asia-Pacific',
    beats: ['Business', 'Foreign Policy', 'National Security', 'Finance/Economics'],
    openAssignments: 1,
    rate: '$0.60–$0.90 / word',
    founded: 'Founded 2011',
    staffSize: '41 staff in Tokyo, Seoul and Manila',
    cadence: 'Daily online, weekly analysis briefing',
    website: 'broadsheetpacific.example',
    bio: 'Broadsheet Pacific reports on the region’s economies, alliances and demographic shifts from bureaus in Tokyo, Seoul and Manila. Editors value in-country language skills and long-term sourcing.',
    coverage: [
      'Regional trade and supply chains',
      'Defense, alliances and maritime disputes',
      'Aging populations and labor migration',
    ],
    paymentTerms: 'Paid within 30 days of publication. Translator and fixer costs reimbursed with receipts.',
  },
  {
    id: 'commonwealth',
    name: 'Commonwealth Ledger',
    city: 'Boston, MA',
    reach: 'local',
    tagline: 'Schools, housing and transit across Greater Boston',
    beats: ['Education', 'Housing', 'Transportation', 'Local'],
    openAssignments: 2,
    rate: '$350–$900 / story',
    founded: 'Founded 2015',
    staffSize: '14 staff',
    cadence: 'Weekday morning newsletter, daily online',
    website: 'commonwealthledger.example',
    bio: 'Commonwealth Ledger is a nonprofit local newsroom covering the decisions that shape daily life in Greater Boston. It works closely with early-career reporters and pairs first-time contributors with an editor from pitch to publication.',
    coverage: [
      'School committees and higher education',
      'Zoning, rents and new construction',
      'MBTA service, safety and budgets',
    ],
    paymentTerms: 'Paid within 21 days of publication. Mileage and transit fares reimbursed. Kill fee of 25%.',
  },
  {
    id: 'highplains',
    name: 'High Plains Dispatch',
    city: 'Denver, CO',
    reach: 'us',
    tagline: 'Water, land and energy reporting from the rural West',
    beats: ['Climate/Environment', 'Agriculture', 'Energy', 'Outdoors'],
    openAssignments: 2,
    rate: '$0.65–$1.00 / word',
    founded: 'Founded 2013',
    staffSize: '11 staff, regional stringers',
    cadence: 'Daily online, monthly long-form feature',
    website: 'highplainsdispatch.example',
    bio: 'High Plains Dispatch covers the communities living with drought, wildfire and the changing energy economy. Editors prioritize on-the-ground reporting and strong original photography.',
    coverage: [
      'Water rights and the Colorado River',
      'Ranching, farming and rural economies',
      'Wildfire, public lands and energy development',
    ],
    paymentTerms: 'Paid on acceptance, within 14 days. Mileage reimbursed at the IRS rate. Photos paid separately.',
  },
  {
    id: 'opendocket',
    name: 'The Open Docket',
    city: 'Washington, DC',
    reach: 'us',
    tagline: 'Courts, civil rights and the law, explained for the public',
    beats: ['Law/Legal Issues', 'Criminal Justice', 'Human Rights', 'Policy'],
    openAssignments: 1,
    rate: '$1.00–$1.50 / word',
    founded: 'Founded 2018',
    staffSize: '16 staff',
    cadence: 'Daily online, weekly court briefing',
    website: 'opendocket.example',
    bio: 'The Open Docket follows cases from trial courts to the Supreme Court, with an emphasis on the people affected by the rulings. Contributors include working reporters, legal scholars and formerly incarcerated writers.',
    coverage: [
      'Federal and state appeals courts',
      'Prisons, sentencing and public defense',
      'Voting rights and civil liberties',
    ],
    paymentTerms: 'Paid within 30 days of acceptance. Court document fees reimbursed. Kill fee of 33%.',
  },
  {
    id: 'secondhelping',
    name: 'Second Helping',
    city: 'Chicago, IL',
    reach: 'us',
    tagline: 'A food magazine about the people behind the plate',
    beats: ['Food', 'Restaurants and bars', 'Culture', 'Travel'],
    openAssignments: 1,
    rate: '$0.75–$1.00 / word',
    founded: 'Founded 2016',
    staffSize: '9 staff',
    cadence: 'Online three times a week, two print issues a year',
    website: 'secondhelping.example',
    bio: 'Second Helping publishes reported features, profiles and essays on how Americans cook, eat and work in food. Pitches with a strong sense of place and a clear central character do best.',
    coverage: [
      'Restaurant labor and ownership',
      'Regional foodways and immigrant kitchens',
      'Farms, markets and supply chains',
    ],
    paymentTerms: 'Paid within 30 days of publication. Recipe development and testing costs covered. Kill fee of 25%.',
  },
  {
    id: 'equator',
    name: 'Equator Report',
    city: 'Nairobi, Kenya',
    reach: 'global',
    tagline: 'Science, climate and development reporting from the Global South',
    beats: ['Science', 'Climate/Environment', 'Health/Wellness', 'Human Rights'],
    openAssignments: 2,
    rate: '$0.50–$0.80 / word',
    founded: 'Founded 2014',
    staffSize: '27 staff, contributors in 30+ countries',
    cadence: 'Daily online, monthly special report',
    website: 'equatorreport.example',
    bio: 'Equator Report commissions local journalists to cover the science and policy affecting communities across Africa, South Asia and Latin America. It offers reporting grants for ambitious cross-border projects.',
    coverage: [
      'Public health and disease outbreaks',
      'Climate adaptation and food security',
      'Conservation and Indigenous land rights',
    ],
    paymentTerms: '40% on commission, 60% on publication. Field expenses and translation covered by agreement.',
  },
];
