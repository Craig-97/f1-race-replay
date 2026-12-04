import { render, screen } from '@testing-library/react';
import { RaceHero } from './RaceHero';
import { withQueryClient } from '~/test/queryClient';
import { makeRace, squareOutline } from '~/test/races';

vi.mock('react', async importActual =>
  (await import('~/test/viewTransitions')).withMarkedTransitions(await importActual())
);

describe('RaceHero', () => {
  it('names its circuit as the race’s card does', () => {
    const { container } = render(<RaceHero race={makeRace()} outline={squareOutline} />, {
      wrapper: withQueryClient()
    });
    expect(container.querySelector('[data-transition]')).toHaveAttribute(
      'data-transition',
      'circuit-9839'
    );
  });

  it('shows round, date, name and circuit, and links to the season and the replay', () => {
    render(<RaceHero race={makeRace()} outline={squareOutline} />, { wrapper: withQueryClient() });
    expect(screen.getByText('Round 24 · 7 Dec 2025')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Abu Dhabi Grand Prix' })
    ).toBeInTheDocument();
    expect(screen.getByText('Yas Marina Circuit, United Arab Emirates')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'All 2025 races' })).toHaveAttribute(
      'href',
      '/races/2025'
    );
    expect(screen.getByRole('link', { name: 'Watch replay' })).toHaveAttribute(
      'href',
      '/races/2025/abu-dhabi/replay'
    );
  });

  it.each(['upcoming', 'pending'] as const)(
    'says when the replay will be ready for a %s race',
    status => {
      render(<RaceHero race={makeRace({ status, winner: undefined })} />, {
        wrapper: withQueryClient()
      });
      expect(screen.getByText('Replay available a few hours after the race.')).toBeInTheDocument();
      expect(screen.queryByRole('link', { name: 'Watch replay' })).not.toBeInTheDocument();
    }
  );
});
