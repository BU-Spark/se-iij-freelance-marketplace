import type { PitchFeedback, PitchStatus } from './dashboard.types';

/** An application moves through the same review states as a pitch */
export type ApplicationStatus = PitchStatus;

/** The editor's decision and notes for one application, stored like a pitch's feedback */
export type ApplicationFeedback = PitchFeedback;

/** A freelancer's saved application to one assignment */
export type Application = {
  note: string;
  samples: string[];
  /** their proposed rate; blank means they accept the listed pay */
  rate: string;
  /** when it was last sent (ISO 8601) */
  sentAt: string;
};

export type ApplicationInput = Pick<Application, 'note' | 'samples' | 'rate'>;

/** How a freelancer responded: a full application, or an answer on the task card */
export type ApplicantKind = 'applied' | 'negotiating' | 'declined';

/** One person who responded, as the assignment's author reads it */
export type Applicant = ApplicationInput & {
  freelancerId: string;
  name: string;
  kind: ApplicantKind;
  /** where the editor's review stands; only applications carry one */
  status?: ApplicationStatus;
  /** the changes they proposed, for a negotiating answer */
  proposal: string;
  /** why they passed, kept for answers saved before declining stopped asking; usually empty */
  reasons: string[];
  at: string;
};

/** One application as the editor reviews it in the Pitches inbox */
export type ApplicationReview = ApplicationInput & {
  /** `${assignmentId}:${freelancerId}`, the same id the inbox and a deep link use */
  id: string;
  assignmentId: string;
  assignmentTitle: string;
  category: string;
  location: string;
  compensation: string;
  deadline: Date | null;
  freelancerId: string;
  name: string;
  status: ApplicationStatus;
  feedback: ApplicationFeedback | null;
  submittedAt: Date;
};

/** A response to one of the editor's assignments, for the inbox */
export type ApplicantUpdate = Pick<Applicant, 'freelancerId' | 'name' | 'kind' | 'at'> & {
  assignmentId: string;
  title: string;
};
