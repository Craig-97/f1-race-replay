import { render, screen, within } from '@testing-library/react';
import { FastestLapRow } from '~/lib/season';
import { FastestLaps } from './FastestLaps';

const makeLap = (overrides: Partial<FastestLapRow> = {}): FastestLapRow => ({
  rank: 1,
  driverNumber: 16,
  code: 'LEC',
  name: 'Charles Leclerc',
  surname: 'Leclerc',
  teamColour: '#ED1131',
  lapNumber: 43,
  time: 86.725,
  gap: null,
  sectors: [18.085, 38.383, 30.257],
  compound: 'hard',
  tyreAge: 12,
  isFastestLap: true,
  fastestSectors: [true, false, true],
  ...overrides
});

const LAPS = [
  makeLap(),
  makeLap({
    rank: 2,
    driverNumber: 4,
    code: 'NOR',
    name: 'Lando Norris',
    surname: 'Norris',
    lapNumber: 51,
    time: 87.137,
    gap: 0.412,
    sectors: [null, 38.1, 30.4],
    compound: 'soft',
    tyreAge: 0,
    isFastestLap: false,
    fastestSectors: [false, true, false]
  }),
  makeLap({
    rank: null,
    driverNumber: 18,
    code: 'STR',
    name: 'Lance Stroll',
    surname: 'Stroll',
    lapNumber: null,
    time: null,
    gap: null,
    sectors: [null, null, null],
    compound: null,
    tyreAge: null,
    isFastestLap: false,
    fastestSectors: [false, false, false]
  })
];

const row = (code: string) =>
  screen.getByRole('rowheader', { name: new RegExp(`^${code}`) }).closest('tr')!;

// A row's cells in column order: Pos, Driver, Lap, Time, Gap, S1, S2, S3, Tyre
const cells = (code: string) => [...row(code).children].map(cell => cell.textContent);

describe('FastestLaps', () => {
  it('has a row per driver with the columns from the spec', () => {
    render(<FastestLaps laps={LAPS} />);
    const table = within(screen.getByRole('region', { name: 'Fastest laps' })).getByRole('table');
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map(header => header.textContent)
    ).toEqual(['Pos', 'Driver', 'Lap', 'Time', 'Gap', 'S1', 'S2', 'S3', 'Tyre']);
    expect(within(table).getAllByRole('row')).toHaveLength(LAPS.length + 1);
    expect(screen.getByRole('heading', { name: 'Fastest laps' })).toHaveClass('sr-only');
  });

  it('shows the lap, time, gap, sectors and tyre of each quickest lap', () => {
    render(<FastestLaps laps={LAPS} />);
    expect(cells('LEC').slice(2)).toEqual([
      '43',
      '1:26.725 Fastest lapLap 43',
      '',
      '18.085 Fastest sector',
      '38.383',
      '30.257 Fastest sector',
      'HHard tyres12 laps'
    ]);
    expect(cells('NOR').slice(2)).toEqual([
      '51',
      '1:27.137Lap 51',
      '+0.412',
      '–',
      '38.100 Fastest sector',
      '30.400',
      'SSoft tyresNew'
    ]);
  });

  it('lists a driver with no timed lap with "–" for every figure and no position', () => {
    render(<FastestLaps laps={LAPS} />);
    const [position, driver, ...figures] = cells('STR');
    expect(position).toBe('–');
    expect(driver).toContain('Sectors–·–·–');
    expect(figures).toEqual(['–', '–', '–', '–', '–', '–', '–']);
  });

  it('colours the fastest lap and the quickest sectors purple, wherever they are shown', () => {
    render(<FastestLaps laps={LAPS} />);
    const purple = [...row('LEC').querySelectorAll('.text-fastest')].map(el => el.textContent);
    // S1 and S3 under the driver (below lg) and in their columns, and the lap time
    expect(purple).toEqual([
      '18.085 Fastest sector',
      '30.257 Fastest sector',
      '1:26.725 Fastest lap',
      '18.085 Fastest sector',
      '30.257 Fastest sector'
    ]);
  });

  it('keeps the sectors and lap number as second lines for phones', () => {
    render(<FastestLaps laps={LAPS} />);
    const [, driver, , time] = row('NOR').children;
    expect(within(driver as HTMLElement).getByText('Sectors').parentElement).toHaveClass(
      'lg:hidden'
    );
    expect(within(time as HTMLElement).getByText('Lap 51')).toHaveClass('lg:hidden');
  });

  it.each([
    ['no rows', []],
    ['no timed laps', [LAPS[2]]]
  ])('says the lap times aren’t available yet with %s', (_, laps) => {
    render(<FastestLaps laps={laps} />);
    expect(screen.getByText('Lap times for this race aren’t available yet.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });
});
