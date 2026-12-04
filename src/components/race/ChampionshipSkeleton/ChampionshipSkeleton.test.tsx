import { render } from '@testing-library/react';
import { StandingsTables } from '../StandingsTables';
import { ChampionshipSkeleton } from './ChampionshipSkeleton';
import { sampleStandings } from '~/test/standings';

const headers = (container: HTMLElement) =>
  [...container.querySelectorAll('thead th')].map(header => header.className);

describe('ChampionshipSkeleton', () => {
  it('has the real tables’ columns, so nothing moves when the standings arrive', () => {
    const skeleton = render(<ChampionshipSkeleton />).container;
    const real = render(
      <StandingsTables standings={sampleStandings} raceName="São Paulo Grand Prix" />
    ).container;
    expect(headers(skeleton)).toEqual(headers(real));
    expect(skeleton.querySelector('tbody tr')!.children).toHaveLength(
      real.querySelector('tbody tr')!.children.length
    );
  });

  it('shows 22 drivers and 11 teams, the teams only from lg, hidden from screen readers', () => {
    const { container } = render(<ChampionshipSkeleton />);
    const tables = [...container.querySelectorAll('table')];
    expect(tables.map(table => table.querySelectorAll('tbody tr').length)).toEqual([22, 11]);
    for (const table of tables) expect(table).toHaveAttribute('aria-hidden', 'true');
    expect(tables[1].closest('.max-lg\\:hidden')).not.toBeNull();
  });
});
