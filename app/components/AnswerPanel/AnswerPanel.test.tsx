import { render, screen } from '@testing-library/react';
import AnswerPanel from './AnswerPanel';

it('shows the reasons and the note together', () => {
  render(<AnswerPanel title="Why they passed" reasons={['Outside my beat']} text="Try me in January." />);
  expect(screen.getByText('Why they passed')).toBeInTheDocument();
  expect(screen.getByRole('listitem')).toHaveTextContent('Outside my beat');
  expect(screen.getByText('Try me in January.')).toBeInTheDocument();
});

it('leaves out the reason list when there are none', () => {
  render(<AnswerPanel title="Proposed changes" text="A later deadline" />);
  expect(screen.queryByRole('list')).not.toBeInTheDocument();
});
