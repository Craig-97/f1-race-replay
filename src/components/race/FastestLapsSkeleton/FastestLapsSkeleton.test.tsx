import { render } from '@testing-library/react';
import { FastestLaps } from '../FastestLaps';
import { FastestLapsSkeleton } from './FastestLapsSkeleton';

const classes = (container: HTMLElement, selector: string) =>
  [...container.querySelectorAll(selector)].map(element => element.className);

const lap = {
  rank: 1,
  driverNumber: 1,
  code: 'VER',
  name: 'Max Verstappen',
  surname: 'Verstappen',
  teamColour: '#4781D7',
  lapNumber: 43,
  time: 86.725,
  gap: null,
  sectors: [18.085, 38.383, 30.257] as [number, number, number],
  compound: 'hard' as const,
  tyreAge: 12,
  isFastestLap: true,
  fastestSectors: [true, true, true] as [boolean, boolean, boolean]
};

describe('FastestLapsSkeleton', () => {
  it('has the real table’s columns, so nothing moves when the laps arrive', () => {
    const skeleton = render(<FastestLapsSkeleton />).container;
    const real = render(<FastestLaps laps={[lap]} />).container;
    expect(classes(skeleton, 'thead th')).toEqual(classes(real, 'thead th'));
    const hidden = (container: HTMLElement) =>
      [...container.querySelector('tbody tr')!.children].map(cell =>
        cell.classList.contains('max-lg:hidden')
      );
    expect(hidden(skeleton)).toEqual(hidden(real));
  });

  it('shows a full grid, hidden from screen readers', () => {
    const { container } = render(<FastestLapsSkeleton />);
    expect(container.querySelectorAll('tbody tr')).toHaveLength(20);
    expect(container.querySelector('table')).toHaveAttribute('aria-hidden', 'true');
  });
});
