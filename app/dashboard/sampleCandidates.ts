/* Temporary sample freelancers who answered the editor desk's sample assignments. All fictional. */
import type { RosterMember } from '../types/dashboard.types';

const candidate = (id: string, name: string, specialty: string, city: string): RosterMember => ({
  id: `sample-freelancer-${id}`,
  name,
  specialty,
  city,
  status: 'available',
  openHours: [],
  note: '',
  weekDays: [],
  monthDays: [],
});

export const SAMPLE_CANDIDATES: RosterMember[] = [
  candidate('maya', 'Maya Chen', 'Housing', 'Brooklyn, NY'),
  candidate('andre', 'Andre Whitfield', 'Politics', 'New York, NY'),
  candidate('sofia', 'Sofia Marquez', 'Criminal Justice', 'Bronx, NY'),
  candidate('tunde', 'Tunde Bakare', 'Data', 'Jersey City, NJ'),
  candidate('leila', 'Leila Haddad', 'Photojournalism', 'Queens, NY'),
];
