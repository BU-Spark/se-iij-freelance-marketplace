/**
 * @jest-environment node
 */
import { db } from './db';
import { DEFAULT_HOMEPAGE_COPY, getHomepageCopy, saveHomepageCopy } from './homepageCopy';

jest.mock('./db', () => ({ db: { query: jest.fn() } }));

const queryMock = db.query as jest.Mock;

beforeEach(() => {
  queryMock.mockReset();
});

const stored = {
  eyebrow: 'The newsroom desk',
  headline: 'Stories start',
  headline_highlight: 'here',
  blurb: 'Pitch an editor and get paid for the work.',
};

describe('getHomepageCopy', () => {
  it('maps the stored row to the shape the page renders', async () => {
    queryMock.mockResolvedValue({ rows: [stored] });

    expect(await getHomepageCopy()).toEqual({
      eyebrow: 'The newsroom desk',
      headline: 'Stories start',
      highlightedLine: 'here',
      blurb: 'Pitch an editor and get paid for the work.',
    });
  });

  it('falls back to the built-in copy before the row exists', async () => {
    queryMock.mockResolvedValue({ rows: [] });

    expect(await getHomepageCopy()).toEqual(DEFAULT_HOMEPAGE_COPY);
  });
});

describe('saveHomepageCopy', () => {
  it('upserts the single row and returns what was stored', async () => {
    const copy = {
      eyebrow: 'The newsroom desk',
      headline: 'Stories start',
      highlightedLine: 'here',
      blurb: 'Pitch an editor and get paid for the work.',
    };
    queryMock.mockResolvedValue({ rows: [stored] });

    expect(await saveHomepageCopy(copy)).toEqual(copy);
    expect(queryMock.mock.calls[0][0]).toContain('ON CONFLICT (id) DO UPDATE');
    expect(queryMock.mock.calls[0][1]).toEqual([
      'The newsroom desk',
      'Stories start',
      'here',
      'Pitch an editor and get paid for the work.',
    ]);
  });
});
