import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ToastProvider } from '../../components/Toast/ToastProvider';
import { HOMEPAGE_COPY } from '../../../test/fixtures/homepage';
import HomepageForm from './HomepageForm';

const renderForm = () =>
  render(
    <ToastProvider>
      <HomepageForm copy={HOMEPAGE_COPY} />
    </ToastProvider>
  );

const originalFetch = global.fetch;
const fetchMock = jest.fn();
// a refused save is logged, which the test asserts through the toast instead
const consoleMock = jest.spyOn(console, 'error').mockImplementation(() => {});

/** Answer the API the way the real route does, echoing the saved copy back */
const accept = () =>
  fetchMock.mockImplementation(
    async (_url: string, init?: RequestInit) =>
      ({
        ok: true,
        json: async () => ({ copy: JSON.parse(String(init?.body)) }),
      }) as unknown as Response
  );

const savedBody = () => JSON.parse(String((fetchMock.mock.calls.at(-1)?.[1] as RequestInit).body));

beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

afterAll(() => {
  global.fetch = originalFetch;
  consoleMock.mockRestore();
});

describe('HomepageForm', () => {
  it('pre-fills the copy the homepage shows', () => {
    renderForm();

    expect(screen.getByLabelText('Eyebrow')).toHaveValue(HOMEPAGE_COPY.eyebrow);
    expect(screen.getByLabelText('Headline')).toHaveValue(HOMEPAGE_COPY.headline);
    expect(screen.getByLabelText('Highlighted line')).toHaveValue(HOMEPAGE_COPY.highlightedLine);
    expect(screen.getByLabelText('Blurb')).toHaveValue(HOMEPAGE_COPY.blurb);
  });

  it('saves the edited copy and confirms it', async () => {
    accept();
    renderForm();

    const blurb = screen.getByLabelText('Blurb');
    await userEvent.clear(blurb);
    await userEvent.type(blurb, 'A new blurb from the team.');

    await userEvent.click(screen.getByRole('button', { name: 'Save copy' }));

    expect(fetchMock).toHaveBeenCalledWith('/api/admin/homepage', expect.objectContaining({ method: 'PUT' }));
    expect(savedBody()).toEqual({ ...HOMEPAGE_COPY, blurb: 'A new blurb from the team.' });
    expect(await screen.findByText('Homepage copy saved.')).toBeInTheDocument();
  });

  it('will not save while a required line is blank', async () => {
    renderForm();

    await userEvent.clear(screen.getByLabelText('Headline'));

    expect(screen.getByRole('button', { name: 'Save copy' })).toBeDisabled();
  });

  it('lets the team hide the eyebrow', async () => {
    accept();
    renderForm();

    await userEvent.clear(screen.getByLabelText('Eyebrow'));
    await userEvent.click(screen.getByRole('button', { name: 'Save copy' }));

    expect(savedBody().eyebrow).toBe('');
  });

  it('reports a refused save', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      json: async () => ({ error: 'Only the Story Match team can change the homepage copy.' }),
    } as unknown as Response);
    renderForm();

    await userEvent.click(screen.getByRole('button', { name: 'Save copy' }));

    expect(await screen.findByText('Only the Story Match team can change the homepage copy.')).toBeInTheDocument();
  });
});
