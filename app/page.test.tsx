import { render, screen } from '@testing-library/react';
import { getHomepageCopy } from '../lib/homepageCopy';
import { HOMEPAGE_COPY } from '../test/fixtures/homepage';
import Home from './page';

jest.mock('../lib/homepageCopy', () => ({
  getHomepageCopy: jest.fn(),
  DEFAULT_HOMEPAGE_COPY: {
    eyebrow: 'The freelance assignment desk',
    headline: 'Welcome to',
    highlightedLine: 'StoryMatch',
    blurb: 'Where newsroom editors meet the independent journalists who can take the work.',
  },
}));

const getHomepageCopyMock = getHomepageCopy as jest.Mock;
const consoleMock = jest.spyOn(console, 'error').mockImplementation(() => {});

/** The homepage is a server component, so it is awaited before the tree is rendered */
const renderHome = async () => render(await Home());

beforeEach(() => {
  jest.clearAllMocks();
  getHomepageCopyMock.mockResolvedValue(HOMEPAGE_COPY);
});

afterAll(() => consoleMock.mockRestore());

describe('Home (StoryMatch welcome page)', () => {
  it('renders the main heading', async () => {
    await renderHome();

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /storymatch/i,
      })
    ).toBeInTheDocument();
  });

  it("renders the 'Let's get started' button linking to signup", async () => {
    await renderHome();

    const cta = screen.getByRole('link', { name: /let's get started/i });
    expect(cta).toBeInTheDocument();
    expect(cta).toHaveAttribute('href', '/signup');
  });

  it('offers existing users a link to log in', async () => {
    await renderHome();

    expect(screen.getByRole('link', { name: /log in/i })).toHaveAttribute('href', '/login');
  });

  it('renders the IIJ logo', async () => {
    await renderHome();

    expect(
      screen.getByRole('img', {
        name: /institute for independent journalists logo/i,
      })
    ).toBeInTheDocument();
  });

  it('renders the feature highlights', async () => {
    await renderHome();

    expect(screen.getByText(/post & find assignments/i)).toBeInTheDocument();
    expect(screen.getByText(/pitch to real editors/i)).toBeInTheDocument();
    expect(screen.getByText(/get paid for your work/i)).toBeInTheDocument();
  });

  it('shows the copy the team saved', async () => {
    await renderHome();

    expect(screen.getByText('The freelance assignment desk')).toBeInTheDocument();
    expect(screen.getByText(/set up your profile in under two minutes/i)).toBeInTheDocument();
  });

  it('hides the eyebrow when it is saved blank', async () => {
    getHomepageCopyMock.mockResolvedValue({ ...HOMEPAGE_COPY, eyebrow: '' });

    await renderHome();

    expect(screen.queryByText('The freelance assignment desk')).not.toBeInTheDocument();
  });

  it('shows the built-in copy when the database cannot be read', async () => {
    getHomepageCopyMock.mockRejectedValue(new Error('ECONNREFUSED'));

    await renderHome();

    expect(screen.getByText('The freelance assignment desk')).toBeInTheDocument();
    expect(screen.getByText(/where newsroom editors meet/i)).toBeInTheDocument();
    expect(consoleMock).toHaveBeenCalled();
  });
});
