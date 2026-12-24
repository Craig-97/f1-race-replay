import { ReactElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Compare } from '~/components/compare';
import { LapChart } from '~/components/lapChart';
import { LapChartDriver, LapHistory, LapTelemetry, QualifyingRow } from '~/lib/season';
import { Qualifying } from './Qualifying';
import { SprintResult } from './SprintResult';
import { Tyres } from './Tyres';
import { makeRace, makeRow, sampleClassification } from '~/test/races';

const inView = vi.hoisted(() => ({ value: true }));
vi.mock('motion/react', async original => ({
  ...(await original<object>()),
  useInView: () => inView.value
}));

const withQueries = (ui: ReactElement) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } })}>
      {ui}
    </QueryClientProvider>
  );

const qualifier = (fields: Partial<QualifyingRow>): QualifyingRow => ({
  position: 1,
  driverNumber: 1,
  code: 'VER',
  name: 'Max Verstappen',
  surname: 'Verstappen',
  team: 'Red Bull Racing',
  teamColour: '#4781D7',
  times: [85.1, 84.5, 83.956],
  fastest: [false, false, true],
  gap: null,
  exit: null,
  ...fields
});

describe('Qualifying', () => {
  it('has each time, the gap, and a divider before those out in Q2 and Q1', () => {
    render(
      <Qualifying
        year={2026}
        rows={[
          qualifier({}),
          qualifier({
            driverNumber: 2,
            code: 'GAS',
            times: [85, 85.169, null],
            gap: 1.059,
            exit: 'Q2'
          }),
          qualifier({ driverNumber: 3, code: 'BOT', times: [null, null, null], exit: 'Q1' })
        ]}
      />
    );
    const rows = screen.getAllByRole('row').map(row => row.textContent);
    expect(rows).toHaveLength(6);
    expect(rows[1]).toContain('1:23.956 (fastest)');
    expect(rows[2]).toBe('Out in Q2');
    expect(rows[3]).toContain('1:25.169');
    expect(rows[3]).toContain('+1.059');
    expect(rows[4]).toBe('Out in Q1');
    expect(rows[5]).toContain('No time');
  });

  // 2026 Miami, sprint qualifying: Albon, 19th, had reached SQ2
  it('has one divider for each session, with a driver a penalty moved back under their own', () => {
    render(
      <Qualifying
        year={2026}
        rows={[
          qualifier({}),
          qualifier({ driverNumber: 2, position: 16, exit: 'Q1' }),
          qualifier({ driverNumber: 3, position: 19, exit: 'Q2' }),
          qualifier({ driverNumber: 4, position: 20, exit: 'Q1' })
        ]}
      />
    );
    const firstCells = screen
      .getAllByRole('row')
      .slice(1)
      .map(row => row.firstChild?.textContent);
    expect(firstCells).toEqual(['1', 'Out in Q2', '19', 'Out in Q1', '16', '20']);
  });

  it('says so when there is none', () => {
    render(<Qualifying year={2026} rows={[]} />);
    expect(screen.getByText(/aren’t available yet/)).toBeInTheDocument();
  });
});

const lapDrivers: LapChartDriver[] = [
  {
    driverNumber: 1,
    code: 'VER',
    name: 'Max Verstappen',
    teamColour: '#4781D7',
    dashed: false,
    places: [2, 1, 1],
    grid: 2,
    finish: 1,
    status: 'finished'
  },
  {
    driverNumber: 77,
    code: 'BOT',
    name: 'Valtteri Bottas',
    teamColour: '#909090',
    dashed: false,
    places: [1, 2, null],
    grid: 1,
    finish: null,
    status: 'dnf'
  }
];

describe('LapChart', () => {
  it('draws a line per driver and follows the one picked, from the keyboard too', async () => {
    const user = userEvent.setup();
    const { container } = render(<LapChart drivers={lapDrivers} />);
    const opacity = () =>
      [...container.querySelectorAll('svg[viewBox="0 0 100 100"] path')].filter(path =>
        path.classList.contains('opacity-15')
      ).length;
    expect(container.querySelectorAll('svg[viewBox="0 0 100 100"] path')).toHaveLength(2);
    expect(opacity()).toBe(0);

    await user.tab();
    expect(screen.getByRole('button', { name: 'Max Verstappen' })).toHaveFocus();
    await user.tab();
    await user.keyboard('{Enter}');
    const picked = screen.getByRole('button', { name: 'Valtteri Bottas' });
    expect(picked).toHaveAttribute('aria-pressed', 'true');
    expect(opacity()).toBe(1);
    expect(screen.getByText(/Out after lap 1/)).toBeInTheDocument();

    await user.click(picked);
    expect(picked).toHaveAttribute('aria-pressed', 'false');
  });

  it.each([
    { status: 'dsq' as const, finish: null, words: 'Start place unknown · Disqualified' },
    // OpenF1 places many cars that retired
    { status: 'dnf' as const, finish: 17, words: 'Start place unknown · Out after lap 1' }
  ])('says "$words"', async ({ status, finish, words }) => {
    render(
      <LapChart drivers={[lapDrivers[0], { ...lapDrivers[1], grid: null, status, finish }]} />
    );
    await userEvent.click(screen.getByRole('button', { name: 'Valtteri Bottas' }));
    expect(screen.getByText(new RegExp(words))).toBeInTheDocument();
  });

  it('reads out the lap under the pointer, and keeps a driver tapped on the chart', () => {
    const { container } = render(<LapChart drivers={lapDrivers} />);
    const plot = container.querySelector('.cursor-pointer.touch-pan-y')!;
    vi.spyOn(plot, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 200, 100));

    fireEvent.pointerMove(plot, { clientX: 100, clientY: 5, pointerType: 'mouse' });
    expect(screen.getByText(/P1 at the end of lap 1/)).toBeInTheDocument();
    fireEvent.click(plot, { clientX: 200, clientY: 90 });
    fireEvent.pointerLeave(plot, { pointerType: 'mouse' });
    expect(screen.getByRole('button', { name: 'Max Verstappen' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  });
});

describe('Tyres', () => {
  it('has a bar of stints per driver, and says who did not finish', () => {
    render(
      <Tyres
        totalLaps={50}
        rows={[
          {
            row: makeRow(),
            stints: [
              { firstLap: 1, lastLap: 1, compound: 'soft', laps: 1 },
              { firstLap: 2, lastLap: 50, compound: 'hard', laps: 49 }
            ]
          },
          {
            row: makeRow({ driverNumber: 5, code: 'BOR', status: 'dns', position: null }),
            stints: []
          }
        ]}
      />
    );
    expect(screen.getByText('Soft, 1 lap, laps 1 to 1')).toBeInTheDocument();
    expect(screen.getByText('Hard, 49 laps, laps 2 to 50')).toBeInTheDocument();
    expect(screen.getByText('dns')).toBeInTheDocument();
    const compounds = within(screen.getByRole('list', { name: 'Compounds' }));
    expect(compounds.getAllByRole('listitem')).toHaveLength(2);
  });
});

describe('SprintResult', () => {
  const sprint = makeRace({ sessionKey: 38, slug: 'qatar', name: 'Qatar Grand Prix Sprint' });

  it('has the classification and the way to its own replay', () => {
    withQueries(
      <SprintResult sprint={sprint} slug="qatar" classification={sampleClassification} />
    );
    expect(screen.getByRole('link', { name: 'Watch sprint replay' })).toHaveAttribute(
      'href',
      '/races/2025/qatar/sprint/replay'
    );
    expect(screen.getByRole('region', { name: 'Sprint' })).toBeInTheDocument();
  });
});

describe('Compare', () => {
  const drivers = [
    { ...makeRow(), driverNumber: 1 },
    { ...makeRow({ code: 'PIA', name: 'Oscar Piastri' }), driverNumber: 81 },
    { ...makeRow({ code: 'NOR', name: 'Lando Norris' }), driverNumber: 4 }
  ];
  const laps: LapHistory = {
    startedAt: 0,
    totalLaps: 2,
    drivers: [
      { driverNumber: 1, ends: [90_000, 180_000], times: [90_000, 90_000], stints: [] },
      { driverNumber: 81, ends: [92_000, 181_500], times: [92_000, 89_500], stints: [] },
      { driverNumber: 4, ends: [95_000], times: [null], stints: [] }
    ]
  };
  const telemetry = (driverNumber: number): LapTelemetry => ({
    driverNumber,
    lapNumber: 2,
    time: 89.5,
    length: 5000,
    speed: Array(300).fill(200 + driverNumber),
    throttle: Array(300).fill(100),
    brake: Array(300).fill(0),
    gear: Array(300).fill(7)
  });
  const fetched = vi.fn();
  beforeEach(() => {
    inView.value = true;
    fetched.mockReset();
    fetched.mockImplementation(async (url: string) =>
      Response.json(telemetry(Number(url.split('/').at(-1))))
    );
    vi.stubGlobal('fetch', fetched);
  });
  afterEach(() => vi.unstubAllGlobals());
  const renderCompare = () => withQueries(<Compare sessionKey={9} laps={laps} drivers={drivers} />);

  it('starts with the top two and reads a lap with the arrow keys', async () => {
    renderCompare();
    expect(screen.getByRole('combobox', { name: 'First driver' })).toHaveDisplayValue(
      'Max Verstappen'
    );
    expect(screen.getByRole('combobox', { name: 'Second driver' })).toHaveDisplayValue(
      'Oscar Piastri'
    );
    const gap = screen.getByRole('slider', { name: 'Gap' });
    fireEvent.keyDown(gap, { key: 'ArrowRight' });
    expect(gap).toHaveAttribute('aria-valuetext', 'Lap 2, Max Verstappen 1.5s ahead');
    expect(screen.getByRole('row', { name: /PIA/, hidden: false })).toBeTruthy();
    expect(screen.getAllByText('1.5s behind')).toHaveLength(1);
    fireEvent.keyDown(gap, { key: 'Escape' });
    expect(screen.getByText('Point at or tap a chart to read a lap.')).toBeInTheDocument();
    await screen.findByRole('slider', { name: 'Speed' });
  });

  it('compares another driver, who can’t be on both sides', async () => {
    renderCompare();
    const second = screen.getByRole('combobox', { name: 'Second driver' });
    expect(within(second).getByRole('option', { name: 'Max Verstappen' })).toBeDisabled();
    await userEvent.selectOptions(second, 'Lando Norris');
    expect(screen.getByText(/VER is ahead of NOR/)).toBeInTheDocument();
    await vi.waitFor(() => expect(fetched).toHaveBeenCalledWith('/api/telemetry/9/4'));
  });

  it('loads the telemetry only once it nears the screen', () => {
    inView.value = false;
    renderCompare();
    expect(fetched).not.toHaveBeenCalled();
  });

  it('shows the values of both laps under the cursor', async () => {
    renderCompare();
    const speed = await screen.findByRole('slider', { name: 'Speed' });
    fireEvent.keyDown(speed, { key: 'End' });
    expect(speed).toHaveAttribute(
      'aria-valuetext',
      'Max Verstappen 201 km/h, Oscar Piastri 281 km/h'
    );
    expect(screen.getByText('5.00 km round the lap')).toBeInTheDocument();
  });

  it('says when the telemetry can’t load, and tries again', async () => {
    fetched.mockImplementation(async () => new Response(null, { status: 503 }));
    renderCompare();
    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t load the telemetry');
    fetched.mockImplementation(async (url: string) =>
      Response.json(telemetry(Number(url.split('/').at(-1))))
    );
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('slider', { name: 'Speed' })).toBeInTheDocument();
  });

  it('still draws one lap when the other driver has none', async () => {
    fetched.mockImplementation(async (url: string) =>
      url.endsWith('/81') ? new Response(null, { status: 404 }) : Response.json(telemetry(1))
    );
    renderCompare();
    await screen.findByRole('slider', { name: 'Speed' });
    expect(screen.getByText('no timed lap')).toBeInTheDocument();
  });
});
