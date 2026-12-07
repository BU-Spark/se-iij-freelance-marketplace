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
export type ApplicantKind = 'applied' | 'interested' | 'negotiating' | 'declined';

/** One person who responded, as the assignment's author reads it */
export type Applicant = ApplicationInput & {
  freelancerId: string;
  name: string;
  kind: ApplicantKind;
  /** the changes they proposed, for a negotiating answer */
  proposal: string;
  /** why they passed, kept for answers saved before declining stopped asking; usually empty */
  reasons: string[];
  at: string;
};

/** A response to one of the editor's assignments, for the inbox */
export type ApplicantUpdate = Pick<Applicant, 'freelancerId' | 'name' | 'kind' | 'at'> & {
  assignmentId: string;
  title: string;
};
