import { render, screen } from '@testing-library/react';
import AssignmentCard from './AssignmentCard';
import type { DeskAssignment } from '../../types/dashboard.types';

const election: DeskAssignment = {
  id: 'election',
  title: 'Election Night Live Coverage: District 4',
  category: 'Reporting/Writing',
  type: 'Reporting',
  urgent: true,
  status: 'open',
  contact: { name: 'Sarah Jenkins', desk: 'News Desk' },
  deadline: new Date(2030, 0, 1, 23, 0),
  location: 'Central City Hall',
  length: '~6 hours',
  rate: { amount: 1.1, unit: 'word', estimate: 1100 },
  invitedIds: ['marcus', 'amara', 'satoshi'],
};

describe('AssignmentCard', () => {
  it('shows the title, contact and pills', () => {
    render(<AssignmentCard assignment={election} />);
    expect(screen.getByRole('heading', { name: /election night/i })).toBeInTheDocument();
    expect(screen.getByText('Sarah Jenkins · News Desk')).toBeInTheDocument();
    expect(screen.getByText('Urgent')).toBeInTheDocument();
    expect(screen.getByText('Open')).toBeInTheDocument();
  });

  it('shows the same details box as the freelancer card', () => {
    render(<AssignmentCard assignment={election} />);
    expect(screen.getByText('Central City Hall')).toBeInTheDocument();
    expect(screen.getByText('Reporting · ~6 hours')).toBeInTheDocument();
    expect(screen.getByText(/\$1\.10 \/ word/)).toBeInTheDocument();
    expect(screen.getByText('Deadline')).toBeInTheDocument();
  });

  it('shows how many people are invited', () => {
    render(<AssignmentCard assignment={election} />);
    expect(screen.getByText('3 invited')).toBeInTheDocument();
  });

  it('says when nobody is invited yet', () => {
    render(<AssignmentCard assignment={{ ...election, urgent: false, invitedIds: [] }} />);
    expect(screen.getByText('No one invited yet')).toBeInTheDocument();
    expect(screen.queryByText('Urgent')).not.toBeInTheDocument();
  });

  it('renders a database-sourced assignment without a type, rate, or deadline like the freelancer card', () => {
    render(
      <AssignmentCard
        assignment={{
          ...election,
          type: undefined,
          rate: undefined,
          deadline: null,
          compensation: '800',
          contact: { name: 'Sam Desk' },
        }}
      />
    );

    expect(screen.getByText('Sam Desk')).toBeInTheDocument();
    expect(screen.getByText('$800')).toBeInTheDocument();
    expect(screen.getByText('—')).toBeInTheDocument();
  });
});
