import { fireEvent, render, screen } from '@testing-library/react';
import Modal from './Modal';

describe('Modal', () => {
  const onClose = jest.fn();

  beforeEach(() => {
    onClose.mockClear();
  });

  const renderModal = () =>
    render(
      <Modal title="Review candidates" subtitle="Pick one to assign." onClose={onClose}>
        <p>Body text</p>
      </Modal>
    );

  it('is a dialog named by its title', () => {
    renderModal();
    expect(screen.getByRole('dialog', { name: 'Review candidates' })).toBeInTheDocument();
    expect(screen.getByText('Pick one to assign.')).toBeInTheDocument();
    expect(screen.getByText('Body text')).toBeInTheDocument();
  });

  it('closes with Escape, the ✕ and the dark background', () => {
    renderModal();
    fireEvent.keyDown(document, { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'Close popup' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it('renders into the body, out of any transformed ancestor', () => {
    // a transform on an ancestor becomes the containing block for a fixed overlay
    const { container } = render(
      <div style={{ transform: 'translateY(0)' }}>
        <Modal title="Create your organization page" onClose={onClose}>
          <p>Body text</p>
        </Modal>
      </div>
    );

    const dialog = screen.getByRole('dialog', { name: 'Create your organization page' });
    expect(container).not.toContainElement(dialog);
    expect(dialog.parentElement?.parentElement).toBe(document.body);
  });
});
