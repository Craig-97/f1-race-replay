import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ErrorMessage } from './ErrorMessage';

describe('ErrorMessage', () => {
  it('says what failed and retries on "Try again"', async () => {
    const onRetry = vi.fn();
    render(<ErrorMessage subject="this race" onRetry={onRetry} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Red flag');
    expect(screen.getByText(/Couldn.t load this race/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('links back to the calendar', () => {
    render(<ErrorMessage subject="this page" onRetry={vi.fn()} />);
    expect(screen.getByRole('link', { name: 'Go to the calendar' })).toHaveAttribute('href', '/');
  });
});
