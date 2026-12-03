import { render, screen } from '@testing-library/react';
import { ToastProvider } from '../../components/Toast/ToastProvider';
import { getHomepageCopy } from '../../../lib/homepageCopy';
import { HOMEPAGE_COPY } from '../../../test/fixtures/homepage';
import HomepagePage from './page';

jest.mock('../../../lib/homepageCopy', () => ({ getHomepageCopy: jest.fn() }));

const getHomepageCopyMock = getHomepageCopy as jest.Mock;
const consoleMock = jest.spyOn(console, 'error').mockImplementation(() => {});

/** The page is a server component; the form inside it needs the app's toast context */
const renderPage = async () => render(<ToastProvider>{await HomepagePage()}</ToastProvider>);

beforeEach(() => {
  jest.clearAllMocks();
  getHomepageCopyMock.mockResolvedValue(HOMEPAGE_COPY);
});

afterAll(() => consoleMock.mockRestore());

describe('HomepagePage', () => {
  it('edits the copy the homepage shows', async () => {
    await renderPage();

    expect(screen.getByLabelText('Headline')).toHaveValue(HOMEPAGE_COPY.headline);
    expect(screen.getByLabelText('Blurb')).toHaveValue(HOMEPAGE_COPY.blurb);
  });

  it('reports a load failure instead of showing the built-in copy as if it were live', async () => {
    getHomepageCopyMock.mockRejectedValue(new Error('db down'));

    await renderPage();

    expect(screen.getByRole('alert')).toHaveTextContent(/couldn.t load the homepage copy/i);
    expect(screen.queryByLabelText('Blurb')).not.toBeInTheDocument();
    expect(consoleMock).toHaveBeenCalled();
  });
});
