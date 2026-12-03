import { render, screen } from '@testing-library/react';
import { ResultsErrorBoundary } from './ResultsErrorBoundary';

const Broken = () => {
  throw new Error('OpenF1 is down');
};

describe('ResultsErrorBoundary', () => {
  beforeEach(() => {
    // React logs the caught error
    vi.spyOn(console, 'error').mockImplementation(vi.fn());
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows the results when they load', () => {
    render(
      <ResultsErrorBoundary>
        <p>Podium</p>
      </ResultsErrorBoundary>
    );
    expect(screen.getByText('Podium')).toBeInTheDocument();
  });

  it('replaces the results with a message and "Try again" when they fail', () => {
    render(
      <ResultsErrorBoundary>
        <Broken />
      </ResultsErrorBoundary>
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Couldn’t load the results. OpenF1 may be busy.'
    );
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});
