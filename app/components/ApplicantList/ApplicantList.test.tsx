import { render, screen } from '@testing-library/react';
import ApplicantList from './ApplicantList';

const declined = {
  freelancerId: 'f-1',
  name: 'Sam Rivera',
  kind: 'declined',
  note: 'Try me again in January.',
  samples: [],
  rate: '',
  proposal: '',
  reasons: ["Timing doesn't work", "Budget doesn't fit"],
  at: new Date().toISOString(),
};

describe('ApplicantList', () => {
  it('shows the editor why a freelancer declined', async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ applicants: [declined] }) });
    render(<ApplicantList assignmentId="a-1" />);

    expect(await screen.findByText('Sam Rivera')).toBeInTheDocument();
    expect(screen.getByText(/Declined/)).toBeInTheDocument();
    expect(screen.getByText('Why they passed')).toBeInTheDocument();
    expect(screen.getByText("Timing doesn't work")).toBeInTheDocument();
    expect(screen.getByText('Try me again in January.')).toBeInTheDocument();
  });

  it('lists a bare decline without an empty feedback panel', async () => {
    const bare = { ...declined, note: '', reasons: [] };
    global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ applicants: [bare] }) });
    render(<ApplicantList assignmentId="a-1" />);

    expect(await screen.findByText('Sam Rivera')).toBeInTheDocument();
    expect(screen.getByText(/Declined/)).toBeInTheDocument();
    expect(screen.queryByText('Why they passed')).not.toBeInTheDocument();
  });
});
