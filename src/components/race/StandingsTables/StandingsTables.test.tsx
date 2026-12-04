import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RaceStandings } from '~/lib/season';
import { StandingsTables } from './StandingsTables';
import { sampleStandings } from '~/test/standings';

const renderTables = (overrides: Partial<RaceStandings> = {}) =>
  render(
    <StandingsTables
      standings={{ ...sampleStandings, ...overrides }}
      raceName="São Paulo Grand Prix"
    />
  );

const drivers = () =>
  screen.getByRole('table', { name: 'Drivers’ championship after the São Paulo Grand Prix' });
const teams = () =>
  screen.getByRole('table', { name: 'Constructors’ championship after the São Paulo Grand Prix' });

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
    expect(cells(/^VER/)).toEqual(['1', '–No change', expect.any(String), '+31', '393']);
    expect(cells(/^GAS/)).toEqual(['2', '2Up 2 places', expect.any(String), '+17', '26']);
    expect(cells(/^OCO/)).toEqual(['3', '1Down 1 place', expect.any(String), '+0.5', '12.5']);
    expect(cells(/^BEA/)).toEqual(['4', 'New', expect.any(String), '–', '0']);
    expect(cells(/Ferrari/)).toEqual(['2', '1Up 1 place', 'Ferrari', '–', '557']);
  });

  it('tags only a driver who isn’t in the race, and shows "–" for a missing position', () => {
    renderTables();
    expect(screen.getAllByText('Not in the race')).toHaveLength(1);
    const [position, , name] = cells(/^SAR/);
    expect(position).toBe('–');
    expect(name).toContain('Logan Sargeant');
    expect(name).toContain('Not in the race');
  });

  it.each([
    [{ includesSprint: true }, 'After round 21 · changes since round 20 · includes the sprint'],
    [{ includesSprint: false }, 'After round 21 · changes since round 20']
  ])('says what the changes compare (%o)', (overrides, line) => {
    renderTables(overrides);
    expect(screen.getByText(line)).toBeInTheDocument();
  });

  it('has no change column when there is nothing to compare with', () => {
    renderTables({ round: 1, previousRound: null, includesSprint: true });
    expect(screen.getByText('After round 1')).toBeInTheDocument();
    expect(headers(drivers())).toEqual(['Pos', 'Driver', '+Pts', 'PtsPoints']);
    expect(headers(teams())).toEqual(['Pos', 'Team', '+Pts', 'PtsPoints']);
    expect(cells(/^GAS/)).toHaveLength(4);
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
