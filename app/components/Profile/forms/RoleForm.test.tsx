import { render, screen, waitFor, within } from '@testing-library/react';
import RoleForm from './RoleForm';

const ORG_ID = '9f1d6c3e-2b4a-4c8d-9e7f-1a2b3c4d5e6f';
const fetchMock = jest.fn();

const renderForm = () =>
  render(
    <RoleForm
      details={{ role: 'editor', facts: { organizationId: ORG_ID, jobTitle: 'News editor' } }}
      onSave={jest.fn()}
      onCancel={jest.fn()}
      editAvailability={false}
    />
  );

const orgSelect = () => screen.getByLabelText(/organisation/i) as HTMLSelectElement;

describe('RoleForm organisation picker', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock;
  });

  it('holds the sample desks back while the real list loads', () => {
    fetchMock.mockReturnValue(new Promise(() => undefined));

    renderForm();

    expect(orgSelect()).toBeDisabled();
    expect(within(orgSelect()).queryByRole('option', { name: 'The Meridian Post' })).not.toBeInTheDocument();
    expect(within(orgSelect()).getByRole('option', { name: 'Loading organisations…' })).toBeInTheDocument();
  });

  it('offers the newsrooms posted through organization signup', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ organizations: [{ id: ORG_ID, name: 'Harbor Desk', city: 'Boston' }] }),
    });

    renderForm();

    await waitFor(() => expect(within(orgSelect()).getByRole('option', { name: 'Harbor Desk' })).toBeInTheDocument());
    expect(orgSelect().value).toBe(ORG_ID);
  });

  it('keeps a saved newsroom selected when the list cannot be read', async () => {
    fetchMock.mockRejectedValue(new Error('offline'));

    renderForm();

    await waitFor(() =>
      expect(within(orgSelect()).getByRole('option', { name: 'Current organisation' })).toBeInTheDocument()
    );
    expect(orgSelect().value).toBe(ORG_ID);
  });
});
