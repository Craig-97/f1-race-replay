import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RaceStandings } from '~/lib/season';
import { StandingsTables } from './StandingsTables';
import { sampleStandings } from '~/test/standings';

const motionState = vi.hoisted(() => ({ reduce: true, see: (): void => undefined }));

vi.mock('motion/react', async importOriginal => ({
  ...(await importOriginal<object>()),
  // Reduced motion keeps the autoplay out of the way unless a test is about it
  useReducedMotion: () => motionState.reduce,
  inView: (_: Element, onSeen: () => void) => {
    motionState.see = onSeen;
    return () => undefined;
  }
}));

const renderTables = (overrides: Partial<RaceStandings> = {}) =>
  render(
    <StandingsTables
      standings={{ ...sampleStandings, ...overrides }}
      raceName="São Paulo Grand Prix"
    />
  );

const drivers = (when = 'after') =>
  screen.getByRole('table', { name: `Drivers’ championship ${when} the São Paulo Grand Prix` });
const teams = (when = 'after') =>
  screen.getByRole('table', {
    name: `Constructors’ championship ${when} the São Paulo Grand Prix`
  });

// The drivers' codes, in row order
const order = (table: HTMLElement) =>
  within(table)
    .getAllByRole('rowheader')
    .map(header => header.textContent!.slice(0, 3));

const view = (name: 'Before' | 'After') => screen.getByRole('radio', { name });

const headers = (table: HTMLElement) =>
  within(table)
    .getAllByRole('columnheader')
    .map(header => header.textContent);

// A row's cells in column order: Pos, change, name, +Pts, Points
const cells = (name: RegExp) =>
  [...screen.getByRole('rowheader', { name }).closest('tr')!.children].map(
    cell => cell.textContent
  );

const NOTE = 'Standings for this race aren’t available yet.';

describe('StandingsTables', () => {
  beforeEach(() => {
    motionState.reduce = true;
    motionState.see = () => undefined;
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('has both championships with the columns from the spec', () => {
    renderTables();
    expect(screen.getByRole('heading', { level: 2, name: 'Championship' })).toHaveClass('sr-only');
    expect(headers(drivers())).toEqual(['Pos', 'Change', 'Driver', '+Pts', 'PtsPoints']);
    expect(headers(teams())).toEqual(['Pos', 'Change', 'Team', '+Pts', 'PtsPoints']);
    expect(screen.getByRole('heading', { level: 3, name: 'Drivers' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Constructors' })).toBeInTheDocument();
  });

  it('shows the standing after the race, places gained or lost and points', () => {
    renderTables();
    expect(cells(/^VER/)).toEqual(['1', '–', expect.any(String), '+31', '393']);
    expect(cells(/^GAS/)).toEqual(['2', '2', expect.any(String), '+17', '26']);
    expect(cells(/^OCO/)).toEqual(['3', '1', expect.any(String), '+0.5', '12.5']);
    expect(cells(/^BEA/)).toEqual(['4', 'New', expect.any(String), '–', '0']);
    expect(cells(/Ferrari/)).toEqual(['2', '1', 'Ferrari', '–', '557']);
    // The number alone doesn't say which way
    const change = (name: string) => screen.getByRole('img', { name }).closest('tr');
    expect(change('Up 2 places')).toHaveTextContent('GAS');
    expect(change('Down 1 place')).toHaveTextContent('OCO');
    expect(change('Up 1 place')).toHaveTextContent('Ferrari');
  });

  it('shows "–" for a missing position', () => {
    renderTables();
    const [position, , name] = cells(/^SAR/);
    expect(position).toBe('–');
    expect(name).toContain('Logan Sargeant');
  });

  it.each([
    [{ includesSprint: true }, 'After round 21 · changes since round 20 · includes the sprint'],
    [{ includesSprint: false }, 'After round 21 · changes since round 20']
  ])('says what the changes compare (%o)', (overrides, line) => {
    renderTables(overrides);
    expect(screen.getByText(line)).toBeInTheDocument();
  });

  it('has no toggle, change or +Pts columns when there is nothing to compare with', () => {
    motionState.reduce = false;
    renderTables({ round: 1, previousRound: null, includesSprint: true });
    expect(screen.getByText('After round 1')).toBeInTheDocument();
    expect(headers(drivers())).toEqual(['Pos', 'Driver', 'PtsPoints']);
    expect(headers(teams())).toEqual(['Pos', 'Team', 'PtsPoints']);
    expect(cells(/^GAS/)).toHaveLength(3);
    expect(
      screen.queryByRole('radiogroup', { name: 'Standings before or after this race' })
    ).not.toBeInTheDocument();
  });

  it('shows the order, positions and points from before the race, and back', async () => {
    renderTables({
      drivers: sampleStandings.drivers!.map(driver => ({
        ...driver,
        previousPoints: driver.previousPosition === null ? null : 100 - driver.previousPosition
      }))
    });
    expect(view('After')).toBeChecked();
    expect(order(drivers())).toEqual(['VER', 'GAS', 'OCO', 'BEA', 'SAR']);

    await userEvent.click(view('Before'));
    // No earlier standing goes last, with no position
    expect(order(drivers('before'))).toEqual(['VER', 'OCO', 'GAS', 'SAR', 'BEA']);
    expect(cells(/^GAS/)).toEqual(['4', expect.any(String), expect.any(String), '+17', '96']);
    expect(cells(/^BEA/)).toEqual(['–', 'New', expect.any(String), '–', '0']);
    expect(teams('before')).toBeInTheDocument();
    // What the weekend changed is hidden, from screen readers too
    for (const shown of [screen.getByText('+17'), screen.getByLabelText('Up 2 places')]) {
      const gain = shown.closest('[aria-hidden="true"]');
      await waitFor(() => expect(gain).toHaveStyle({ opacity: '0' }));
    }

    await userEvent.keyboard('{ArrowRight}');
    expect(view('After')).toBeChecked();
    expect(order(drivers())).toEqual(['VER', 'GAS', 'OCO', 'BEA', 'SAR']);
    expect(screen.getByText('+17')).toHaveAttribute('aria-hidden', 'false');
    await waitFor(() => expect(screen.getByText('+17')).toHaveStyle({ opacity: '1' }));
  });

  it('raises only the rows that gained places, over the ones they overtake', () => {
    renderTables();
    const row = (name: RegExp) => screen.getByRole('rowheader', { name }).closest('tr');
    expect(row(/^GAS/)).toHaveClass('relative', 'z-10', 'bg-row');
    expect(row(/Ferrari/)).toHaveClass('z-10');
    for (const name of [/^VER/, /^OCO/, /^BEA/]) expect(row(name)).not.toHaveClass('z-10');
  });

  it('opens on Before with motion allowed, and plays After once the tables are seen', () => {
    motionState.reduce = false;
    vi.useFakeTimers();
    renderTables();
    expect(view('Before')).toBeChecked();
    expect(screen.getByText('+17')).toHaveAttribute('aria-hidden', 'true');

    act(() => motionState.see());
    act(() => vi.advanceTimersByTime(400));
    expect(view('After')).toBeChecked();
    expect(drivers()).toBeInTheDocument();
    expect(screen.getByText('+17')).toHaveAttribute('aria-hidden', 'false');
  });

  // CSS only: from lg both panels show and the switch is hidden
  it('shows one championship at a time below lg, drivers first, by mouse or keyboard', async () => {
    renderTables();
    const panel = (name: string) => screen.getByRole('region', { name });
    const group = screen.getByRole('radiogroup', { name: 'Championship table' });
    expect(group).toHaveClass('lg:hidden');
    expect(screen.getByRole('radio', { name: 'Drivers' })).toBeChecked();
    expect(panel('Drivers')).not.toHaveClass('max-lg:hidden');
    expect(panel('Constructors')).toHaveClass('max-lg:hidden');

    await userEvent.click(screen.getByRole('radio', { name: 'Constructors' }));
    expect(panel('Drivers')).toHaveClass('max-lg:hidden');
    expect(panel('Constructors')).not.toHaveClass('max-lg:hidden');

    await userEvent.keyboard('{ArrowLeft}');
    expect(screen.getByRole('radio', { name: 'Drivers' })).toBeChecked();
    expect(panel('Constructors')).toHaveClass('max-lg:hidden');
  });

  it.each([
    ['drivers', 'Constructors’'],
    ['teams', 'Drivers’']
  ])('replaces the %s table with a note, keeping the other', (missing, kept) => {
    renderTables({ [missing]: null });
    expect(screen.getAllByText(NOTE)).toHaveLength(1);
    expect(screen.getByRole('table', { name: new RegExp(kept) })).toBeInTheDocument();
    expect(screen.getAllByRole('table')).toHaveLength(1);
    expect(screen.getByRole('radiogroup', { name: 'Championship table' })).toBeInTheDocument();
  });

  it('shows only the note when neither table has rows', () => {
    renderTables({ drivers: null, teams: null });
    expect(screen.getByText(NOTE)).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument();
    expect(screen.queryByText(/After round/)).not.toBeInTheDocument();
  });
});
