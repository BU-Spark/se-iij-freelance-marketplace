import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { EditorListing } from '../../../../lib/organization';
import { NAV_ITEMS } from '../../../components/NavMenu/config/navConfig';
import EditorCard from './EditorCard';

const editor: EditorListing = {
  id: 'user-1',
  name: 'Dana Okafor',
  jobTitle: 'Metro editor',
  email: 'dana@example.com',
  location: null,
  desks: ['Politics', 'Government Accountability'],
  organizationName: 'The Meridian Post',
  organizationCity: 'New York, NY',
};

describe('EditorCard', () => {
  it('shows the name, job title and desks', () => {
    render(<EditorCard editor={editor} />);

    expect(screen.getByRole('heading', { name: editor.name })).toBeInTheDocument();
    expect(screen.getByText(editor.jobTitle)).toBeInTheDocument();
    editor.desks.forEach((desk) => expect(screen.getByText(desk)).toBeInTheDocument());
  });

  it('names the newsroom they work for and links their email', () => {
    render(<EditorCard editor={editor} />);

    expect(screen.getByText('The Meridian Post')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: editor.email })).toHaveAttribute('href', `mailto:${editor.email}`);
  });

  it('says where the editor is based, falling back to the newsroom city', () => {
    const { rerender } = render(<EditorCard editor={editor} />);
    expect(screen.getByText('New York, NY')).toBeInTheDocument();

    rerender(<EditorCard editor={{ ...editor, location: 'Brooklyn, NY' }} />);
    expect(screen.getByText('Brooklyn, NY')).toBeInTheDocument();
    expect(screen.queryByText('New York, NY')).not.toBeInTheDocument();
  });

  it('leaves out the newsroom and desks an editor has not filled in', () => {
    render(
      <EditorCard editor={{ ...editor, organizationName: null, organizationCity: null, location: null, desks: [] }} />
    );

    expect(screen.queryByText('Newsroom')).not.toBeInTheDocument();
    expect(screen.queryByText('Based in')).not.toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Desks' })).not.toBeInTheDocument();
  });

  it('offers a flag that opens the report form for that editor', async () => {
    render(<EditorCard editor={editor} />);

    await userEvent.click(screen.getByRole('button', { name: `Report ${editor.name}` }));

    expect(screen.getByRole('dialog', { name: 'Report this account' })).toBeInTheDocument();
  });

  it('is reachable from the freelancer menu, after Organizations', () => {
    const keys = NAV_ITEMS.freelancer.map((item) => item.key);

    expect(NAV_ITEMS.freelancer).toContainEqual(
      expect.objectContaining({ label: 'Editors', href: '/dashboard/freelancer/editors' })
    );
    expect(keys.indexOf('editors')).toBe(keys.indexOf('organizations') + 1);
  });
});
