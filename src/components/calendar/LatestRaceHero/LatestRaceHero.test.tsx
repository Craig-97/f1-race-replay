import { render, screen } from '@testing-library/react';
import { LatestRaceHero } from './LatestRaceHero';
import { withQueryClient } from '~/test/queryClient';
import { makeRace, squareOutline } from '~/test/races';

describe('LatestRaceHero', () => {
  it('names the race, its date and winner, and links to its replay', () => {
    render(<LatestRaceHero race={makeRace()} outline={squareOutline} />, {
      wrapper: withQueryClient()
    });
    const section = screen.getByRole('region', { name: 'Abu Dhabi Grand Prix' });
    expect(section).toHaveTextContent('Latest race');
    expect(section).toHaveTextContent('7 Dec 2025');
    expect(section).toHaveTextContent('VERMax Verstappen');
    expect(screen.getByRole('link', { name: 'Watch replay' })).toHaveAttribute(
      'href',
      '/races/2025/abu-dhabi/replay'
    );
  });
});
