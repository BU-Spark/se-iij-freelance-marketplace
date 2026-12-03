import { fireEvent, render, screen, within } from '@testing-library/react';
import OrganizationDetailsPage from './page';

const type = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const submit = () => fireEvent.click(screen.getByRole('button', { name: /create organization page/i }));

describe('Organization signup, step 2', () => {
  beforeEach(() => {
    window.scrollTo = jest.fn();
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ organization: { id: 'org-1', name: 'Signal Room', city: 'Remote' } }),
    });
    render(<OrganizationDetailsPage />);
  });

  it('asks about the newsroom and its public page', () => {
    expect(screen.getByRole('group', { name: /your newsroom/i })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: /what freelancers see/i })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /^local/i })).toBeChecked();
  });

  it('points out what is missing and focuses the first problem', () => {
    submit();

    expect(screen.getByRole('alert')).toHaveTextContent(/check the highlighted fields/i);
    expect(screen.getByLabelText(/^organization name/i)).toHaveFocus();
    expect(screen.getByText(/pick at least one beat/i)).toBeInTheDocument();
  });

  it('previews the card as the newsroom types', () => {
    const preview = screen.getByRole('region', { name: /preview of your organization card/i });
    expect(preview).toHaveTextContent('Your organization');

    type(/^organization name/i, 'Signal Room');

    expect(within(preview).getByRole('heading', { name: 'Signal Room' })).toBeInTheDocument();
  });

  const fillIn = () => {
    type(/^organization name/i, 'Signal Room');
    type(/^website/i, 'signalroom.org');
    type(/^city/i, 'Remote');
    type(/^tagline/i, 'Technology and public life');
    type(/^about/i, 'A nonprofit newsroom.');
    fireEvent.focus(screen.getByRole('combobox', { name: /beats/i }));
    fireEvent.click(screen.getByRole('option', { name: 'Tech' }));
  };

  const sent = () => JSON.parse((global.fetch as jest.Mock).mock.lastCall[1].body);

  it('posts complete details, pops up a confirmation and lets them go back', async () => {
    fillIn();
    submit();

    const popup = await screen.findByRole('dialog', { name: /posted successfully/i });
    expect(popup).toHaveTextContent('Signal Room has been posted successfully.');
    expect(global.fetch).toHaveBeenCalledWith('/api/organizations', expect.objectContaining({ method: 'POST' }));
    expect(sent()).toMatchObject({ name: 'Signal Room', beats: ['Tech'] });

    fireEvent.click(within(popup).getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Signal Room has been posted successfully.');

    fireEvent.click(screen.getByRole('button', { name: /edit details/i }));
    expect(screen.getByLabelText(/^organization name/i)).toHaveValue('Signal Room');
  });

  it('stays on the form and shows why the server refused', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: false,
      json: async () => ({ error: 'Log in to post your organization.' }),
    });

    fillIn();
    submit();

    expect(await screen.findByRole('alert')).toHaveTextContent('Log in to post your organization.');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByLabelText(/^organization name/i)).toHaveValue('Signal Room');
  });
});
