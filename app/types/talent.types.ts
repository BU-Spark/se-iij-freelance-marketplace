import type { RosterMember } from './dashboard.types';
import type { FilterCondition, FilterMatch, FilterOperator } from '../utils/filter.utils';

/** What the filter builder can narrow a search by */
export type TalentFilterField = 'beat' | 'medium' | 'location';

/** `isNot` excludes the people who match the value instead of keeping them */
export type TalentFilterOperator = FilterOperator;

/** One row of the filter builder, e.g. "Beat is Politics" */
export type TalentCondition = FilterCondition<TalentFilterField>;

/** Whether every condition has to hold (`all`, AND) or just one (`any`, OR) */
export type TalentFilterMatch = FilterMatch;

export type TalentFilters = {
  q?: string;
  /** Kept while the URL still carries one value per field; the builder replaces them */
  beat?: string;
  medium?: string;
  location?: string;
  /** Conditions built in the filter builder, combined with `match` */
  conditions?: TalentCondition[];
  match?: TalentFilterMatch;
  availableNow?: boolean;
};

export type TalentClip = { title: string; url: string; type?: string; description?: string };

export type TalentProfile = {
  shortBio: string;
  longBio: string;
  communityCovered: string;
  rate: string;
  tools: string[];
  portfolio: TalentClip[];
};

export type TalentMember = RosterMember & {
  mediums: string[];
  availableNow: boolean;
  profile: TalentProfile;
};

export type TalentFilterOptions = { beats: string[]; mediums: string[]; locations: string[] };
