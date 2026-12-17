import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ReplayLoader } from './ReplayLoader';
import { squareOutline } from '~/test/races';

describe('ReplayLoader', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('draws the circuit and moves from loading to the first-build message after 4 s', () => {
    vi.useFakeTimers();
    const { container } = render(
      <ReplayLoader phase="loading" onRetry={vi.fn()} outline={squareOutline} />
    );

    expect(screen.getByRole('status')).toHaveTextContent('Loading replay…');
    expect(container.querySelector('svg')).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(4000));

    expect(screen.getByRole('status')).toHaveTextContent(
      'Building this replay for the first time.'
    );
  });

  it('inserts a new alert element on failure rather than changing the status’s role', () => {
    const { rerender } = render(<ReplayLoader phase="loading" onRetry={vi.fn()} />);
    const status = screen.getByRole('status');

    rerender(<ReplayLoader phase="error" onRetry={vi.fn()} />);

    expect(screen.getByRole('alert')).not.toBe(status);
    expect(status).not.toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('shows the retry notice', () => {
    render(<ReplayLoader phase="retrying" errorKind="network" onRetry={vi.fn()} />);

    expect(screen.getByRole('status')).toHaveTextContent('Can’t reach the server. Retrying…');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('shows the failure with Try again, without the outline', async () => {
    const onRetry = vi.fn();
    const { container } = render(
      <ReplayLoader phase="error" errorKind="building" onRetry={onRetry} outline={squareOutline} />
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Couldn’t load this replay.');
    expect(container.querySelector('svg')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(onRetry).toHaveBeenCalledOnce();
  });
  // Bold italic, like every italic display heading: semi-bold italic is not a loaded face
  it.each([
    { phase: 'loading', errorKind: undefined, title: 'Loading replay…' },
    { phase: 'retrying', errorKind: 'network', title: 'Can’t reach the server. Retrying…' },
    { phase: 'error', errorKind: 'building', title: 'Couldn’t load this replay.' }
  ] as const)(
    'sets the $phase title in bold italic display type',
    ({ phase, errorKind, title }) => {
      render(<ReplayLoader phase={phase} errorKind={errorKind} onRetry={vi.fn()} />);

      const heading = screen.getByText(title);
      expect(heading).toHaveClass('font-display', 'font-bold', 'italic');
      expect(heading).not.toHaveClass('font-semibold');
    }
  );
});
