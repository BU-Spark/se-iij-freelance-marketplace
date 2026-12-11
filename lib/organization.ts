import { db } from './db';
import { DEFAULT_ORGS } from '../app/onboarding/constants';
import { displayName } from '../app/utils/value.utils';

/** One editor who works at an organization */
export type OrganizationMember = {
  id: string;
  name: string;
  jobTitle: string;
  location: string | null;
  /** the desks they look after, e.g. ["Politics", "Climate"] */
  desks: string[];
};

/** An editor as freelancers see them on the Editors page: the team details plus newsroom and contact */
export type EditorListing = OrganizationMember & {
  email: string;
  /** the newsroom's display name, or null when they have not picked one */
  organizationName: string | null;
  /** where the newsroom is, for editors who did not give their own location */
  organizationCity: string | null;
};

type OrganizationMemberRow = {
  id: string;
  first_name: string;
  last_name: string;
  job_title: string;
  location: string | null;
  desks: string[] | null;
};

type EditorListingRow = OrganizationMemberRow & {
  email: string;
  organization_id: string | null;
  /** set when organization_id points at a newsroom posted through organization signup */
  organization_name: string | null;
  organization_city: string | null;
};

const MEMBER_COLUMNS = 'u.id, u.first_name, u.last_name, e.job_title, e.location, e.desks';

const toMember = (row: OrganizationMemberRow): OrganizationMember => ({
  id: row.id,
  name: displayName(row.first_name, row.last_name, 'Unnamed editor'),
  jobTitle: row.job_title,
  location: row.location || null,
  desks: row.desks ?? [],
});

/**
 * An editor's organization_id is either a posted newsroom's id (joined in the query) or one of the
 * built-in onboarding newsrooms; an id that matches neither is left unnamed rather than shown raw.
 */
function toListing(row: EditorListingRow): EditorListing {
  const builtIn = DEFAULT_ORGS.find((org) => org.id === row.organization_id);

  return {
    ...toMember(row),
    email: row.email,
    organizationName: row.organization_name ?? builtIn?.name ?? null,
    organizationCity: row.organization_city ?? builtIn?.city ?? null,
  };
}

/**
 * Everyone whose editor row points at this organization. Organizations are still just a TEXT id
 * on `editors`, so this is the only place the team exists.
 */
export async function listOrganizationTeam(organizationId: string): Promise<OrganizationMember[]> {
  const { rows } = await db.query<OrganizationMemberRow>(
    `SELECT ${MEMBER_COLUMNS}
       FROM users u
       JOIN editors e ON e.user_id = u.id
      WHERE e.organization_id = $1
      ORDER BY u.first_name, u.last_name`,
    [organizationId]
  );

  return rows.map(toMember);
}

/** Every editor freelancers can reach, A to Z; suspended accounts are left out */
export async function listEditors(): Promise<EditorListing[]> {
  const { rows } = await db.query<EditorListingRow>(
    `SELECT ${MEMBER_COLUMNS}, u.email, e.organization_id,
            o.name AS organization_name, o.city AS organization_city
       FROM users u
       JOIN editors e ON e.user_id = u.id
       LEFT JOIN organizations o ON o.id::text = e.organization_id
      WHERE 'editor' = ANY(u.roles)
        AND u.suspended_at IS NULL
      ORDER BY u.first_name, u.last_name`
  );

  return rows.map(toListing);
}
