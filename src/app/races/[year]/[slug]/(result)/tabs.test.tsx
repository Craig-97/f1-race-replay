import { cloneElement, ReactElement, ReactNode } from 'react';
import { render, renderHook, screen } from '@testing-library/react';
import { getRace } from '~/lib/data/season';
import { Race } from '~/lib/season';
import ChampionshipPage, { generateMetadata as championshipMetadata } from './championship/page';
import ComparePage, { generateMetadata as compareMetadata } from './compare/page';
import FastestLapsPage, { generateMetadata as fastestLapsMetadata } from './fastest-laps/page';
import LapChartPage, { generateMetadata as lapChartMetadata } from './lap-chart/page';
import RacePage, { generateMetadata as raceMetadata } from './page';
import QualifyingPage, { generateMetadata as qualifyingMetadata } from './qualifying/page';
import TyresPage, { generateMetadata as tyresMetadata } from './tyres/page';
import { makeRace } from '~/test/races';

vi.mock('~/lib/data/season', () => ({ getRace: vi.fn(), getLatestRace: vi.fn() }));
vi.mock('~/lib/data/raceResult', () => ({ getRaceResult: vi.fn() }));
vi.mock('~/lib/data/fastestLaps', () => ({ getFastestLaps: vi.fn() }));
vi.mock('~/lib/data/qualifying', () => ({ getQualifying: vi.fn() }));
vi.mock('~/lib/data/lapHistory', () => ({ getLapHistory: vi.fn() }));
vi.mock('~/lib/data/raceStandings', () => ({ getRaceStandings: vi.fn() }));

/* The React Compiler gives these components hooks, so they're called inside one */
const call = <T,>(component: () => T) => renderHook(component).result.current;

const props = () => ({ params: Promise.resolve({ year: '2025', slug: 'abu-dhabi' }) }) as never;

const metadataFor = async (overrides: Partial<Race> | null) => {
  vi.mocked(getRace).mockResolvedValue(overrides === null ? null : makeRace(overrides));
  return Promise.all(
    [raceMetadata, fastestLapsMetadata, championshipMetadata].map(generate =>
      call(() => generate(props()))
    )
  );
};

const Broken = (): ReactNode => {
  throw new Error('OpenF1 is down');
};

describe('each results tab', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each([
    { Page: RacePage, heading: 'Classification', subject: 'the results' },
    { Page: QualifyingPage, heading: 'Qualifying', subject: 'the qualifying times' },
    { Page: LapChartPage, heading: 'Lap chart', subject: 'the lap chart' },
    { Page: TyresPage, heading: 'Tyres', subject: 'the tyre data' },
    { Page: ComparePage, heading: 'Compare', subject: 'the lap times' },
    { Page: FastestLapsPage, heading: 'Fastest laps', subject: 'the lap times' },
    { Page: ChampionshipPage, heading: 'Championship', subject: 'the standings' }
  ])('replaces only its own content when $heading fails', ({ Page, heading, subject }) => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    // The page's panel holds its own error boundary: fail what's inside it
    const panel = call(() => Page(props())) as ReactElement<{ children: ReactElement }>;
    render(
      cloneElement(panel, undefined, cloneElement(panel.props.children, undefined, <Broken />))
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      `Couldn’t load ${subject}. OpenF1 may be busy.`
    );
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: heading })).toHaveClass('sr-only');
  });

  it('has the description from the spec', async () => {
    const metadata = await metadataFor({});
    expect(metadata.map(({ description }) => description)).toEqual([
      'Results of the 2025 Abu Dhabi Grand Prix, its fastest laps and the championship after it, and its replay as live timing.',
      "Every driver's fastest lap in the 2025 Abu Dhabi Grand Prix: lap time, sectors, the lap it was set on and the tyre.",
      "Drivers' and constructors' standings after the 2025 Abu Dhabi Grand Prix: points gained and places up or down."
    ]);
  });

  it.each(['upcoming', 'pending'] as const)(
    'has no metadata of its own on the redirecting tabs of an %s race',
    async status => {
      const [race, fastestLaps, championship] = await metadataFor({ status, winner: undefined });
      expect(race.title).toBe('Abu Dhabi Grand Prix 2025');
      expect(fastestLaps).toEqual({});
      expect(championship).toEqual({});
    }
  );

  it.each([
    { tab: 'Qualifying', generate: qualifyingMetadata },
    { tab: 'Lap chart', generate: lapChartMetadata },
    { tab: 'Tyres', generate: tyresMetadata },
    { tab: 'Compare drivers', generate: compareMetadata }
  ])('titles the $tab tab of a finished race only', async ({ tab, generate }) => {
    vi.mocked(getRace).mockResolvedValue(makeRace());
    expect((await call(() => generate(props()))).title).toBe(`${tab}: Abu Dhabi Grand Prix 2025`);
    vi.mocked(getRace).mockResolvedValue(makeRace({ status: 'upcoming', winner: undefined }));
    expect(await call(() => generate(props()))).toEqual({});
  });

  it('has no metadata for an unknown race', async () => {
    expect(await metadataFor(null)).toEqual([{}, {}, {}]);
  });
});
