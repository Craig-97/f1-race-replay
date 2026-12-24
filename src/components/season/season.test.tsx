import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DriverSeason } from './DriverSeason';
import { SeasonCharts } from './SeasonCharts';
import { sampleSeason } from '~/test/seasonStats';

vi.mock('~/lib/data', () => ({}));

const row = (name: RegExp) => screen.getByRole('row', { name });

describe('the season standings', () => {
  it('lists both championships, each driver linked to their season', () => {
    render(<SeasonCharts stats={sampleSeason} />);
    const drivers = screen.getByRole('table', { name: 'Drivers' });
    expect(within(drivers).getByRole('link', { name: 'Max Verstappen' })).toHaveAttribute(
      'href',
      '/races/2026/drivers/ver'
    );
    expect(within(drivers).getAllByRole('row')).toHaveLength(3);
    expect(row(/Red Bull Racing 2 58/)).toBeInTheDocument();
  });

  it('charts the championship picked, and shows only its table on a phone', async () => {
    render(<SeasonCharts stats={sampleSeason} />);
    const table = (name: string) => screen.getByRole('table', { name }).closest('section');
    expect(screen.getByRole('region', { name: 'Drivers’ points by round' })).toBeInTheDocument();
    expect(table('Constructors')).toHaveClass('max-lg:hidden');

    await userEvent.click(screen.getByRole('radio', { name: 'Constructors' }));
    expect(
      screen.getByRole('region', { name: 'Constructors’ points by round' })
    ).toBeInTheDocument();
    expect(table('Constructors')).not.toHaveClass('max-lg:hidden');
    expect(table('Drivers')).toHaveClass('max-lg:hidden');
  });

  it('writes out the season of the line picked', async () => {
    render(<SeasonCharts stats={sampleSeason} />);
    await userEvent.click(screen.getByRole('button', { name: /VER|Verstappen/ }));
    expect(screen.getByText(/33 points after round 2, Chinese Grand Prix/)).toBeInTheDocument();
  });
});

describe('a driver’s season', () => {
  it('has the figures and every race, sprints included', () => {
    render(<DriverSeason stats={sampleSeason} driver={sampleSeason.drivers[0]} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Max Verstappen' })).toBeInTheDocument();
    expect(screen.getByText('Best finish').nextSibling).toHaveTextContent('P1');
    expect(row(/1 Australian Grand Prix 4 .*Up 3 places.* 25/)).toBeInTheDocument();
    expect(row(/Chinese Grand Prix 2 DNF 0/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Chinese Grand Prix Sprint' })).toHaveAttribute(
      'href',
      '/races/2026/chinese/sprint'
    );
  });

  it('says which races a driver missed', () => {
    render(<DriverSeason stats={sampleSeason} driver={sampleSeason.drivers[1]} />);
    expect(row(/Australian Grand Prix Didn’t race/)).toBeInTheDocument();
  });

  it('reads the points of a round with the arrow keys', async () => {
    render(<DriverSeason stats={sampleSeason} driver={sampleSeason.drivers[0]} />);
    screen.getByRole('slider', { name: 'Championship points' }).focus();
    await userEvent.keyboard('{End}');
    expect(screen.getByText('Round 2, Chinese Grand Prix: 33 points')).toBeInTheDocument();
  });
});
