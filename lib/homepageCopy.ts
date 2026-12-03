import { db } from './db';

/** The hero copy the public homepage shows; the team edits it from the admin Homepage tab */
export type HomepageCopy = {
  /** The small line above the headline; blank hides it */
  eyebrow: string;
  /** The plain first line of the headline */
  headline: string;
  /** The second headline line, shown in the gradient highlight */
  highlightedLine: string;
  /** The paragraph under the headline */
  blurb: string;
};

/** Stands in until the team saves a copy, and on the homepage if the row cannot be read */
export const DEFAULT_HOMEPAGE_COPY: HomepageCopy = {
  eyebrow: 'The freelance assignment desk',
  headline: 'Welcome to the',
  highlightedLine: 'StoryMatch',
  blurb:
    'Where newsroom editors meet the independent journalists who can take the work. Set up your profile in under two minutes.',
};

type HomepageCopyRow = {
  eyebrow: string;
  headline: string;
  /** stored as `headline_*` so the two headline lines group together in the table */
  headline_highlight: string;
  blurb: string;
};

const HOMEPAGE_COPY_COLUMNS = 'eyebrow, headline, headline_highlight, blurb';

const toHomepageCopy = (row: HomepageCopyRow): HomepageCopy => ({
  eyebrow: row.eyebrow,
  headline: row.headline,
  highlightedLine: row.headline_highlight,
  blurb: row.blurb,
});

/** The copy the homepage shows; the built-in text stands in until the single row exists */
export async function getHomepageCopy(): Promise<HomepageCopy> {
  const result = await db.query<HomepageCopyRow>(
    `SELECT ${HOMEPAGE_COPY_COLUMNS}
       FROM homepage_copy
      WHERE id = TRUE`
  );

  const row = result.rows[0];
  return row ? toHomepageCopy(row) : DEFAULT_HOMEPAGE_COPY;
}

/** Rewrites the single row and returns the copy the homepage will show on its next load */
export async function saveHomepageCopy(copy: HomepageCopy): Promise<HomepageCopy> {
  const result = await db.query<HomepageCopyRow>(
    `INSERT INTO homepage_copy (id, eyebrow, headline, headline_highlight, blurb, updated_at)
     VALUES (TRUE, $1, $2, $3, $4, NOW())
     ON CONFLICT (id) DO UPDATE
        SET eyebrow = EXCLUDED.eyebrow,
            headline = EXCLUDED.headline,
            headline_highlight = EXCLUDED.headline_highlight,
            blurb = EXCLUDED.blurb,
            updated_at = NOW()
     RETURNING ${HOMEPAGE_COPY_COLUMNS}`,
    [copy.eyebrow, copy.headline, copy.highlightedLine, copy.blurb]
  );

  const row = result.rows[0];
  return row ? toHomepageCopy(row) : copy;
}
