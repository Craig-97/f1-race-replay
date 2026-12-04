import { prerender } from 'react-dom/static';
import { screen } from '@testing-library/react';
import { SeasonCalendar } from './SeasonCalendar';
import { makeRace } from '~/test/races';

vi.mock('~/lib/data', () => ({
  getSeason: async () => [
    makeRace({ round: 1, slug: 'bahrain', name: 'Bahrain Grand Prix', sessionKey: 1 }),
    makeRace({ round: 2, slug: 'jeddah', name: 'Saudi Arabian Grand Prix', sessionKey: 2 }),
    makeRace({ round: 3, status: 'upcoming', winner: undefined, sessionKey: 3 })
  ],
  getSeasonYears: async () => [2023, 2024, 2025]
}));

describe('SeasonCalendar', () => {
  it('shows the heading, the switcher, the hero slot and a card per race in order', async () => {
    // An async Server Component: render it the way the server does
    const { prelude } = await prerender(<SeasonCalendar year={2025} hero={<p>Hero</p>} />);
    document.body.innerHTML = await new Response(prelude).text();
    expect(screen.getByRole('heading', { level: 1, name: '2025 Season' })).toHaveClass(
      'text-5xl',
      'sm:text-7xl'
    );
    expect(
      screen.getByText('Pick a Grand Prix and rewatch it as live timing.')
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '2025' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByText('Hero')).toBeInTheDocument();
    expect(
      screen.getAllByRole('heading', { level: 2 }).map(heading => heading.textContent)
    ).toEqual(['Bahrain Grand Prix', 'Saudi Arabian Grand Prix', 'Abu Dhabi Grand Prix']);
  });

  it('can head the season with a smaller h2, under a page headline, with h3 cards', async () => {
    const { prelude } = await prerender(<SeasonCalendar year={2025} headingLevel={2} />);
    document.body.innerHTML = await new Response(prelude).text();
    expect(screen.getByRole('heading', { level: 2, name: '2025 Season' })).toHaveClass(
      'text-4xl',
      'sm:text-5xl'
    );
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
    expect(
      screen.getAllByRole('heading', { level: 3 }).map(heading => heading.textContent)
    ).toEqual(['Bahrain Grand Prix', 'Saudi Arabian Grand Prix', 'Abu Dhabi Grand Prix']);
  });
});
