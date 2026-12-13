import { render, screen } from '@testing-library/react';
import { FastestLapRow } from '~/lib/season';
import { FastestLapsRow } from './FastestLapsRow';

const row: FastestLapRow = {
  rank: 1,
  driverNumber: 1,
  code: 'VER',
  name: 'Max Verstappen',
  surname: 'Verstappen',
  teamColour: '#3671C6',
  lapNumber: 40,
  time: 86.725,
  gap: null,
  sectors: [18.085, null, 30.2],
  compound: 'soft',
  tyreAge: 3,
  isFastestLap: true,
  fastestSectors: [true, false, false]
} as FastestLapRow;

const renderRow = () =>
  render(
    <table>
      <tbody>
        <FastestLapsRow row={row} index={0} />
      </tbody>
    </table>
  );

describe('FastestLapsRow', () => {
  it('marks only the fastest sectors purple and says so', () => {
    renderRow();
    expect(screen.getAllByText('Fastest sector').length).toBeGreaterThan(0);
    const purple = document.querySelectorAll('.text-fastest');
    expect(purple.length).toBeGreaterThan(0);
    expect(document.querySelector('.text-personal-best')).toBeNull();
  });

  it('shows "–" for a sector with no time and names the fastest lap', () => {
    renderRow();
    expect(screen.getAllByText('–').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Fastest lap').length).toBeGreaterThan(0);
  });
});
