import { db } from './db';
import { UUID_PATTERN } from '../app/utils/validation.utils';
import { applicationReviewId } from '../app/utils/application.utils';
import { STATUS_FOR_DECISION } from '../app/utils/pitch.utils';
import type {
  Applicant,
  ApplicantUpdate,
  Application,
  ApplicationFeedback,
  ApplicationInput,
  ApplicationReview,
  ApplicationStatus,
} from '../app/types/applications.types';

type ApplicationRow = { note: string; samples: string[] | null; rate: string; updated_at: Date };

type ApplicantRow = {
  assignment_id: string;
  title: string;
  freelancer_user_id: string;
  name: string;
  kind: Applicant['kind'];
  note: string;
  samples: string[] | null;
  rate: string;
  status: ApplicationStatus | null;
  feedback: ApplicationFeedback | null;
  proposal: string;
  reasons: string[] | null;
  at: Date;
};

const toApplication = (row: ApplicationRow): Application => ({
  note: row.note,
  samples: row.samples ?? [],
  rate: row.rate,
  sentAt: new Date(row.updated_at).toISOString(),
});

/** This freelancer's application to one assignment, or null when they have not applied */
export async function getApplication(assignmentId: string, freelancerUserId: string): Promise<Application | null> {
  if (!UUID_PATTERN.test(assignmentId) || !UUID_PATTERN.test(freelancerUserId)) return null;

  const { rows } = await db.query<ApplicationRow>(
    `SELECT note, samples, rate, updated_at
       FROM assignment_applications
      WHERE assignment_id = $1 AND freelancer_user_id = $2`,
    [assignmentId, freelancerUserId]
  );
  return rows[0] ? toApplication(rows[0]) : null;
}

/** Every application this freelancer has sent, by assignment id, so the task cards can show which are applied */
export async function listApplicationsBy(freelancerUserId: string): Promise<Record<string, Application>> {
  if (!UUID_PATTERN.test(freelancerUserId)) return {};

  const { rows } = await db.query<ApplicationRow & { assignment_id: string }>(
    `SELECT assignment_id, note, samples, rate, updated_at
       FROM assignment_applications
      WHERE freelancer_user_id = $1`,
    [freelancerUserId]
  );
  return Object.fromEntries(rows.map((row) => [row.assignment_id, toApplication(row)]));
}

/** Saves the application, replacing the one this freelancer sent before */
export async function saveApplication(
  assignmentId: string,
  freelancerUserId: string,
  input: ApplicationInput
): Promise<Application | null> {
  if (!UUID_PATTERN.test(assignmentId) || !UUID_PATTERN.test(freelancerUserId)) return null;

  const { rows } = await db.query<ApplicationRow>(
    `INSERT INTO assignment_applications (assignment_id, freelancer_user_id, note, samples, rate)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (assignment_id, freelancer_user_id) DO UPDATE
        SET note = EXCLUDED.note,
            samples = EXCLUDED.samples,
            rate = EXCLUDED.rate,
            -- a revised application is news again, so the editor reviews the new version
            status = 'new',
            feedback = NULL,
            feedback_at = NULL,
            updated_at = NOW()
     RETURNING note, samples, rate, updated_at`,
    [assignmentId, freelancerUserId, input.note, input.samples, input.rate]
  );
  return rows[0] ? toApplication(rows[0]) : null;
}

/** Withdraws an application. False means there was none. */
export async function deleteApplication(assignmentId: string, freelancerUserId: string): Promise<boolean> {
  if (!UUID_PATTERN.test(assignmentId) || !UUID_PATTERN.test(freelancerUserId)) return false;

  const result = await db.query(
    'DELETE FROM assignment_applications WHERE assignment_id = $1 AND freelancer_user_id = $2',
    [assignmentId, freelancerUserId]
  );
  return (result.rowCount ?? 0) > 0;
}

const NAME = `TRIM(u.first_name || ' ' || u.last_name) AS name`;

/* `scope` is one of the two fixed clauses below, never anything a caller typed */
const applicationsWhere = (scope: string) => `
  SELECT a.id AS assignment_id, a.title, x.freelancer_user_id, ${NAME},
         'applied' AS kind, x.note, x.samples, x.rate, x.status, x.feedback,
         '' AS proposal, '{}'::text[] AS reasons, x.updated_at AS at
    FROM assignment_applications x
    JOIN assignments a ON a.id = x.assignment_id
    JOIN users u ON u.id = x.freelancer_user_id
   WHERE ${scope} AND x.freelancer_user_id <> a.created_by_user_id`;

const answersWhere = (scope: string) => `
  SELECT a.id AS assignment_id, a.title, x.freelancer_user_id, ${NAME},
         x.kind, x.note, '{}'::text[] AS samples, '' AS rate, NULL::text AS status, NULL::jsonb AS feedback,
         x.proposal, x.reasons, x.answered_at AS at
    FROM assignment_responses x
    JOIN assignments a ON a.id = x.assignment_id
    JOIN users u ON u.id = x.freelancer_user_id
   WHERE ${scope} AND x.freelancer_user_id <> a.created_by_user_id
     AND x.kind IN ('declined', 'negotiating')`;

/** 42P01 = the table is not there yet, on a database that has not been migrated */
const isMissingTable = (error: unknown) => (error as { code?: string }).code === '42P01';

/** Applications and task card answers together, newest first */
async function loadRows(scope: string, id: string): Promise<ApplicantRow[]> {
  const [applications, answers] = await Promise.all([
    db.query<ApplicantRow>(applicationsWhere(scope), [id]).catch((error) => {
      if (!isMissingTable(error)) throw error;
      console.error('Run `npm run db:migrate` to create the assignment_applications table.');
      return { rows: [] as ApplicantRow[] };
    }),
    db.query<ApplicantRow>(answersWhere(scope), [id]),
  ]);

  return [...applications.rows, ...answers.rows].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
}

/** Everyone who responded to one assignment. Callers check the reader wrote it. */
export async function listApplicants(assignmentId: string): Promise<Applicant[]> {
  if (!UUID_PATTERN.test(assignmentId)) return [];

  return (await loadRows('a.id = $1', assignmentId)).map((row) => ({
    freelancerId: row.freelancer_user_id,
    name: row.name || 'A freelancer',
    kind: row.kind,
    status: row.status ?? undefined,
    note: row.note,
    samples: row.samples ?? [],
    rate: row.rate,
    proposal: row.proposal,
    reasons: row.reasons ?? [],
    at: new Date(row.at).toISOString(),
  }));
}

/** Responses across every assignment this editor posted */
export async function listApplicantUpdates(editorUserId: string): Promise<ApplicantUpdate[]> {
  if (!UUID_PATTERN.test(editorUserId)) return [];

  return (await loadRows('a.created_by_user_id = $1', editorUserId)).map((row) => ({
    assignmentId: row.assignment_id,
    title: row.title,
    freelancerId: row.freelancer_user_id,
    name: row.name || 'A freelancer',
    kind: row.kind,
    at: new Date(row.at).toISOString(),
  }));
}

type ApplicationReviewRow = {
  assignment_id: string;
  title: string;
  category: string;
  location: string;
  compensation: string;
  deadline: Date | null;
  freelancer_user_id: string;
  name: string;
  note: string;
  samples: string[] | null;
  rate: string;
  status: ApplicationStatus;
  feedback: ApplicationFeedback | null;
  updated_at: Date;
};

/**
 * Every application to an assignment this editor posted, newest first, as the Pitches inbox
 * reviews them. A database that has not run the migration yet shows an empty list.
 */
export async function listApplicationReviews(editorUserId: string): Promise<ApplicationReview[]> {
  if (!UUID_PATTERN.test(editorUserId)) return [];

  const { rows } = await db
    .query<ApplicationReviewRow>(
      `SELECT x.assignment_id, a.title, a.category, a.location, a.compensation, a.deadline,
              x.freelancer_user_id, ${NAME}, x.note, x.samples, x.rate, x.status, x.feedback, x.updated_at
         FROM assignment_applications x
         JOIN assignments a ON a.id = x.assignment_id
         JOIN users u ON u.id = x.freelancer_user_id
        WHERE a.created_by_user_id = $1 AND x.freelancer_user_id <> a.created_by_user_id
        ORDER BY x.updated_at DESC`,
      [editorUserId]
    )
    .catch((error) => {
      if (!isMissingTable(error)) throw error;
      console.error('Run `npm run db:migrate` to create the assignment_applications table.');
      return { rows: [] as ApplicationReviewRow[] };
    });

  return rows.map((row) => ({
    id: applicationReviewId(row.assignment_id, row.freelancer_user_id),
    assignmentId: row.assignment_id,
    assignmentTitle: row.title,
    category: row.category,
    location: row.location,
    compensation: row.compensation,
    deadline: row.deadline ? new Date(row.deadline) : null,
    freelancerId: row.freelancer_user_id,
    name: row.name || 'A freelancer',
    note: row.note,
    samples: row.samples ?? [],
    rate: row.rate,
    status: row.status,
    feedback: row.feedback,
    submittedAt: new Date(row.updated_at),
  }));
}

/** Moves an application along the desk's review. False means there is no such application. */
export async function setApplicationStatus(
  assignmentId: string,
  freelancerUserId: string,
  status: ApplicationStatus
): Promise<boolean> {
  if (!UUID_PATTERN.test(assignmentId) || !UUID_PATTERN.test(freelancerUserId)) return false;

  const result = await db.query(
    `UPDATE assignment_applications
        SET status = $3
      WHERE assignment_id = $1 AND freelancer_user_id = $2`,
    [assignmentId, freelancerUserId, status]
  );
  return (result.rowCount ?? 0) > 0;
}

/** Stores the editor's decision + notes and moves the application to the matching status */
export async function saveApplicationFeedback(
  assignmentId: string,
  freelancerUserId: string,
  feedback: ApplicationFeedback
): Promise<boolean> {
  if (!UUID_PATTERN.test(assignmentId) || !UUID_PATTERN.test(freelancerUserId)) return false;

  const result = await db.query(
    `UPDATE assignment_applications
        SET feedback = $3::jsonb,
            feedback_at = NOW(),
            status = $4
      WHERE assignment_id = $1 AND freelancer_user_id = $2`,
    [assignmentId, freelancerUserId, JSON.stringify(feedback), STATUS_FOR_DECISION[feedback.decision]]
  );
  return (result.rowCount ?? 0) > 0;
}
