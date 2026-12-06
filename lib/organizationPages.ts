import { db } from './db';
import type { OrgProfile, OrgReach } from '../app/dashboard/freelancer/organizations/constants';
import type { OrgDetails } from '../app/organizations/signup/orgSignup';

type OrganizationRow = {
  id: string;
  name: string;
  website: string;
  city: string;
  reach: OrgReach;
  tagline: string;
  bio: string;
  beats: string[] | null;
  rate: string;
};

const ORGANIZATION_COLUMNS = 'id, name, website, city, reach, tagline, bio, beats, rate';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Fields signup never asks for stay unset, and nothing links assignments to these pages yet */
const toProfile = (row: OrganizationRow): OrgProfile => ({
  id: row.id,
  name: row.name,
  website: row.website,
  city: row.city,
  reach: row.reach,
  tagline: row.tagline,
  bio: row.bio,
  beats: row.beats ?? [],
  rate: row.rate || '—',
  openAssignments: 0,
});

/** Every posted newsroom page, newest first */
export async function listOrganizationPages(): Promise<OrgProfile[]> {
  const { rows } = await db.query<OrganizationRow>(
    `SELECT ${ORGANIZATION_COLUMNS}
       FROM organizations
      ORDER BY created_at DESC`
  );

  return rows.map(toProfile);
}

/**
 * The posted name for an organization id, or null when the id belongs to one of the built-in
 * sample desks. Posted pages are keyed by a UUID, so anything else cannot match.
 */
export async function findOrganizationPageName(id: string): Promise<string | null> {
  if (!UUID_PATTERN.test(id)) return null;

  const { rows } = await db.query<{ name: string }>('SELECT name FROM organizations WHERE id = $1', [id]);
  return rows[0]?.name ?? null;
}

/** Posts this account's newsroom page, or rewrites the one it already posted */
export async function saveOrganizationPage(ownerClerkId: string, details: OrgDetails): Promise<OrgProfile> {
  const { rows } = await db.query<OrganizationRow>(
    `INSERT INTO organizations (owner_clerk_id, name, website, city, reach, tagline, bio, beats, rate)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     ON CONFLICT (owner_clerk_id) DO UPDATE
       SET name = EXCLUDED.name,
           website = EXCLUDED.website,
           city = EXCLUDED.city,
           reach = EXCLUDED.reach,
           tagline = EXCLUDED.tagline,
           bio = EXCLUDED.bio,
           beats = EXCLUDED.beats,
           rate = EXCLUDED.rate,
           updated_at = NOW()
     RETURNING ${ORGANIZATION_COLUMNS}`,
    [
      ownerClerkId,
      details.name,
      details.website,
      details.city,
      details.reach,
      details.tagline,
      details.bio,
      details.beats,
      details.rate,
    ]
  );

  return toProfile(rows[0]);
}
