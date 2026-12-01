import type { ReactElement } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import TalentSearch from './TalentSearch';
import { ToastProvider } from '../../components/Toast/ToastProvider';
import type { TalentFilterOptions, TalentMember } from '../../types/talent.types';

const replace = jest.fn();

jest.mock('next/navigation', () => ({
  useRouter: () => ({ replace }),
  usePathname: () => '/dashboard/talent',
}));

const member = (overrides: Partial<TalentMember> = {}): TalentMember => ({
  id: 'user-1',
  name: 'Sarah Jenkins',
  specialty: 'Politics',
  beats: ['Politics', 'Housing'],
  city: 'Leeds, UK',
  status: 'available',
  openHours: [{ start: 9, end: 17 }],
  note: 'Available 09:00–17:00 today',
  weekDays: [true, true, true, true, true, false, false],
  monthDays: Array(30).fill(true),
  mediums: ['Text', 'Audio'],
  availableNow: true,
  profile: { shortBio: '', longBio: '', communityCovered: '', rate: '', tools: [], portfolio: [] },
  ...overrides,
});

const options: TalentFilterOptions = {
  beats: ['Housing', 'Politics'],
  mediums: ['Audio', 'Text'],
  locations: ['Dakar', 'Leeds, UK'],
};

const renderPage = (ui: ReactElement) => render(<ToastProvider>{ui}</ToastProvider>);

const originalFetch = global.fetch;
const fetchMock = jest.fn();

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockResolvedValue({ ok: true, json: async () => ({ saved: [] }) });
  global.fetch = fetchMock as unknown as typeof fetch;
});

afterAll(() => {
  global.fetch = originalFetch;
});

describe('TalentSearch', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    replace.mockClear();
  });

  afterEach(() => jest.useRealTimers());

  it('shows the results, collapsed, with a count', () => {
    renderPage(
      <TalentSearch
        filters={{}}
        options={options}
        results={[member(), member({ id: 'user-2', name: 'Amara Diallo' })]}
      />
    );

    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'Sarah Jenkins',
      'Amara Diallo',
    ]);
    expect(screen.getAllByRole('button', { name: 'View profile' })).toHaveLength(2);
    expect(screen.getByText('2 freelancers')).toBeInTheDocument();
  });

  it('waits for typing to pause before searching, then puts the search in the URL', () => {
    renderPage(<TalentSearch filters={{}} options={options} results={[member()]} />);

    const search = screen.getByLabelText('Search');
    fireEvent.change(search, { target: { value: 'hou' } });
    fireEvent.change(search, { target: { value: 'housing' } });
    expect(replace).not.toHaveBeenCalled();

    act(() => jest.advanceTimersByTime(300));

    expect(replace).toHaveBeenCalledTimes(1);
    expect(replace).toHaveBeenCalledWith('/dashboard/talent?q=housing', { scroll: false });
  });

  it('adds a condition to the builder and puts it in the URL', () => {
    renderPage(<TalentSearch filters={{ q: 'housing' }} options={options} results={[member()]} />);

    fireEvent.click(screen.getByRole('button', { name: /add filter/i }));

    expect(replace).toHaveBeenLastCalledWith('/dashboard/talent?q=housing&f=beat%3Ais%3AHousing', { scroll: false });
  });

  it('changes a condition operator', () => {
    const filters = { conditions: [{ field: 'beat' as const, operator: 'is' as const, value: 'Housing' }] };
    renderPage(<TalentSearch filters={filters} options={options} results={[member()]} />);

    fireEvent.change(screen.getByLabelText('Filter 1 condition'), { target: { value: 'isNot' } });

    expect(replace).toHaveBeenLastCalledWith('/dashboard/talent?f=beat%3Ais-not%3AHousing', { scroll: false });
  });

  it('starts a new field on its own first value', () => {
    const filters = { conditions: [{ field: 'beat' as const, operator: 'is' as const, value: 'Housing' }] };
    renderPage(<TalentSearch filters={filters} options={options} results={[member()]} />);

    fireEvent.change(screen.getByLabelText('Filter 1 field'), { target: { value: 'medium' } });

    expect(replace).toHaveBeenLastCalledWith('/dashboard/talent?f=medium%3Ais%3AAudio', { scroll: false });
  });

  it('removes a condition', () => {
    const filters = {
      conditions: [
        { field: 'beat' as const, operator: 'is' as const, value: 'Housing' },
        { field: 'medium' as const, operator: 'is' as const, value: 'Audio' },
      ],
    };
    renderPage(<TalentSearch filters={filters} options={options} results={[member()]} />);

    fireEvent.click(screen.getByRole('button', { name: 'Remove filter 1' }));

    expect(replace).toHaveBeenLastCalledWith('/dashboard/talent?f=medium%3Ais%3AAudio', { scroll: false });
  });

  it('can match any condition when the builder holds more than one', () => {
    const filters = {
      conditions: [
        { field: 'beat' as const, operator: 'is' as const, value: 'Housing' },
        { field: 'medium' as const, operator: 'is' as const, value: 'Audio' },
      ],
    };
    renderPage(<TalentSearch filters={filters} options={options} results={[member()]} />);

    fireEvent.click(screen.getByRole('button', { name: 'Match any' }));

    expect(replace).toHaveBeenLastCalledWith(
      '/dashboard/talent?f=beat%3Ais%3AHousing&f=medium%3Ais%3AAudio&match=any',
      { scroll: false }
    );
  });

  it('shows the match control on a shared link that asks for any, even with one condition', () => {
    const filters = {
      match: 'any' as const,
      conditions: [{ field: 'beat' as const, operator: 'is' as const, value: 'Housing' }],
    };
    renderPage(<TalentSearch filters={filters} options={options} results={[member()]} />);

    fireEvent.click(screen.getByRole('button', { name: 'Match all' }));

    expect(replace).toHaveBeenLastCalledWith('/dashboard/talent?f=beat%3Ais%3AHousing', { scroll: false });
  });

  it('keeps the free-now chip alongside the builder', () => {
    renderPage(<TalentSearch filters={{ q: 'housing' }} options={options} results={[member()]} />);

    fireEvent.click(screen.getByRole('button', { name: /free right now/i }));

    expect(replace).toHaveBeenLastCalledWith('/dashboard/talent?q=housing&available=1', { scroll: false });
  });

  it('clears every filter at once', () => {
    renderPage(
      <TalentSearch
        filters={{
          q: 'housing',
          conditions: [{ field: 'beat', operator: 'is', value: 'Politics' }],
          availableNow: true,
        }}
        options={options}
        results={[]}
      />
    );

    expect(screen.getByText(/no freelancers match that search/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Clear filters (3)' }));

    expect(replace).toHaveBeenLastCalledWith('/dashboard/talent', { scroll: false });
    expect(screen.getByLabelText('Search')).toHaveValue('');
  });

  it('saves a freelancer and marks the card', async () => {
    jest.useRealTimers();
    renderPage(<TalentSearch filters={{}} options={options} results={[member()]} />);

    fireEvent.click(screen.getByRole('button', { name: 'Save Sarah Jenkins to your roster' }));

    expect(await screen.findByText('Saved')).toBeInTheDocument();
    expect(screen.getByText('Saved Sarah Jenkins to your roster')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith('/api/roster/invites', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ freelancerIds: ['user-1'], notify: false }),
    });
  });

  it('shows freelancers who are already on the roster as saved', () => {
    renderPage(<TalentSearch filters={{}} options={options} results={[member()]} savedIds={['user-1']} />);

    expect(screen.getByText('Saved')).toBeInTheDocument();
  });

  it('reports a refused save and leaves the card alone', async () => {
    jest.useRealTimers();
    fetchMock.mockResolvedValue({ ok: false, json: async () => ({ error: 'Only editors have a roster.' }) });
    renderPage(<TalentSearch filters={{}} options={options} results={[member()]} />);

    fireEvent.click(screen.getByRole('button', { name: 'Save Sarah Jenkins to your roster' }));

    expect(await screen.findByText('Only editors have a roster.')).toBeInTheDocument();
    expect(screen.queryByText('Saved')).not.toBeInTheDocument();
  });

  it('says when nobody has joined yet, and when the search failed', () => {
    const { unmount } = renderPage(<TalentSearch filters={{}} options={options} results={[]} />);
    expect(screen.getByText(/no freelancers have finished setting up/i)).toBeInTheDocument();
    unmount();

    renderPage(<TalentSearch filters={{}} options={options} results={[]} loadFailed />);
    expect(screen.getByRole('alert')).toHaveTextContent(/couldn.t be searched/i);
  });
});
