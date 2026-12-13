import { render, screen, within } from '@testing-library/react';
import { DriverStint } from '~/lib/replay';
import { StintList } from './StintList';

const STINTS: DriverStint[] = [
  { compound: 'intermediate', firstLap: 1, lastLap: 32, tyreAgeAtStart: 0 },
  { compound: 'wet', firstLap: 33, lastLap: 33, tyreAgeAtStart: 3 },
  { compound: 'intermediate', firstLap: 34, lastLap: null, tyreAgeAtStart: null }
];

const items = () =>
  within(screen.getByRole('list', { name: 'Stints' }))
    .getAllByRole('listitem')
    .map(item => item.textContent);

describe('StintList', () => {
  it('spells each stint out in full', () => {
    render(<StintList stints={STINTS} variant="full" />);

    expect(items()).toEqual([
      'IIntermediate tyresLaps 1–32New',
      'WWet tyresLap 33Used, 3 laps',
      'IIntermediate tyresLap 34 on'
    ]);
  });

  it('shows short chips when compact, read out in full', () => {
    render(<StintList stints={STINTS} variant="compact" />);

    expect(items()).toEqual([
      'IIntermediate tyres1–32NewLaps 1–32, New',
      'WWet tyres33Used 3Lap 33, Used, 3 laps',
      'IIntermediate tyres34–Lap 34 on'
    ]);
    // The short forms are for the eye only
    expect(screen.getByText('34–')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText('Used 3')).toHaveAttribute('aria-hidden', 'true');
  });
});
