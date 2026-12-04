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
    expect(screen.getByRole('heading', { name: 'Results' })).not.toHaveClass('sr-only');
  });

  it('names what failed, with its heading hidden inside a tab', () => {
    render(
      <ResultsErrorBoundary heading="Fastest laps" subject="the lap times" hideHeading>
        <Broken />
      </ResultsErrorBoundary>
    );
    expect(screen.getByRole('region', { name: 'Fastest laps' })).toContainElement(
      screen.getByRole('alert')
    );
    expect(screen.getByRole('heading', { name: 'Fastest laps' })).toHaveClass('sr-only');
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Couldn’t load the lap times. OpenF1 may be busy.'
    );
  });

  it('gives each message its own id', () => {
    render(
      <>
        <ResultsErrorBoundary heading="Podium">
          <Broken />
        </ResultsErrorBoundary>
        <ResultsErrorBoundary>
          <Broken />
        </ResultsErrorBoundary>
      </>
    );
    expect(screen.getByRole('region', { name: 'Podium' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Results' })).toBeInTheDocument();
  });
});
