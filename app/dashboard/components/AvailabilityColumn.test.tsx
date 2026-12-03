import { render, screen } from '@testing-library/react';
import AvailabilityColumn from './AvailabilityColumn';
import { SAMPLE_ROSTER as ROSTER } from '../../../test/fixtures/roster';

it('lists the roster in the order it was given', () => {
  const roster = [
    { ...ROSTER[0], id: 'second', name: 'Zed Lane', city: 'London' },
    { ...ROSTER[0], id: 'first', name: 'Amy Chen', city: 'London' },
  ];

  render(<AvailabilityColumn roster={roster} />);

  const names = screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent);
  expect(names).toEqual(['Zed Lane', 'Amy Chen']);
});
