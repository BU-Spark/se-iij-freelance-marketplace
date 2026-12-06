import { fireEvent, render, screen } from '@testing-library/react';
import type { EditorListing } from '../../../../lib/organization';
import EditorDirectory from './EditorDirectory';

const editor = (overrides: Partial<EditorListing>): EditorListing => ({
  id: 'user-1',
  name: 'Joey Lam',
  jobTitle: 'News editor',
  email: 'joey@example.com',
  location: 'Boston',
  desks: ['Politics'],
  organizationName: 'Commonwealth Ledger',
  organizationCity: 'Boston, MA',
  ...overrides,
});

const editors = [
  editor({}),
  editor({
    id: 'user-2',
    name: 'Ana Ruiz',
    email: 'ana@example.com',
    location: null,
    desks: ['Climate', 'Science'],
    organizationName: 'Gulf Coast Wire',
    organizationCity: 'Houston, TX',
  }),
];

const searchBox = () => screen.getByRole('combobox', { name: 'Search' });
const search = (text: string) => fireEvent.change(searchBox(), { target: { value: text } });

describe('EditorDirectory', () => {
  it('shows every editor before a search', () => {
    render(<EditorDirectory editors={editors} />);

    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(2);
    expect(screen.getByRole('status')).toHaveTextContent('Showing 2 of 2 editors');
  });

  it('narrows the list by name, newsroom, desk or city', () => {
    render(<EditorDirectory editors={editors} />);

    search('climate');
    expect(screen.getByRole('heading', { name: 'Ana Ruiz' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Joey Lam' })).not.toBeInTheDocument();

    search('commonwealth');
    expect(screen.getByRole('heading', { name: 'Joey Lam' })).toBeInTheDocument();

    search('houston');
    expect(screen.getByRole('heading', { name: 'Ana Ruiz' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Showing 1 of 2 editors');
  });

  it('says so when nothing matches, and clears back to everyone', () => {
    render(<EditorDirectory editors={editors} />);

    search('sports');
    expect(screen.getByText(/No editors match “sports”/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(screen.getByRole('status')).toHaveTextContent('Showing 2 of 2 editors');
  });

  it('offers matching editors, newsrooms, desks and cities while typing', () => {
    render(<EditorDirectory editors={editors} />);

    fireEvent.focus(searchBox());
    search('c');
    const options = screen.getAllByRole('option').map((option) => option.textContent);
    expect(options).toEqual(
      expect.arrayContaining(['Commonwealth LedgerNewsroom', 'Gulf Coast WireNewsroom', 'ClimateDesk', 'ScienceDesk'])
    );
  });

  it('fills in the search when a suggestion is picked', () => {
    render(<EditorDirectory editors={editors} />);

    fireEvent.focus(searchBox());
    search('gulf');
    fireEvent.click(screen.getByRole('option', { name: /Gulf Coast Wire/ }));

    expect(searchBox()).toHaveValue('Gulf Coast Wire');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Showing 1 of 2 editors');
  });

  it('picks a suggestion with the arrow keys and Enter', () => {
    render(<EditorDirectory editors={editors} />);

    fireEvent.focus(searchBox());
    search('poli');
    fireEvent.keyDown(searchBox(), { key: 'ArrowDown' });
    fireEvent.keyDown(searchBox(), { key: 'Enter' });

    expect(searchBox()).toHaveValue('Politics');
    expect(screen.getByRole('heading', { name: 'Joey Lam' })).toBeInTheDocument();
  });
});
