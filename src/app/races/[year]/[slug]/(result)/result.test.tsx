import { existsSync } from 'node:fs';
import path from 'node:path';
import { cloneElement, isValidElement, ReactElement, ReactNode } from 'react';
import { cacheLife, navigation } from 'next/cache';
import { useSelectedLayoutSegment } from 'next/navigation';
import { render, renderHook, screen } from '@testing-library/react';
import { getFastestLaps } from '~/lib/data/fastestLaps';
import { getRaceResult } from '~/lib/data/raceResult';
import { getRaceStandings } from '~/lib/data/raceStandings';
import { getLatestRace, getRace } from '~/lib/data/season';
import { getWeekendResults } from '~/lib/data/weekendResults';
import { Race } from '~/lib/season';
import ChampionshipPage, { generateMetadata as championshipMetadata } from './championship/page';
import FastestLapsPage, { generateMetadata as fastestLapsMetadata } from './fastest-laps/page';
import ResultLayout, { generateStaticParams } from './layout';
import RacePage, { generateMetadata as raceMetadata } from './page';
import { withQueryClient } from '~/test/queryClient';
import { makeRace, sampleClassification } from '~/test/races';
import { sampleStandings } from '~/test/standings';

const router = vi.hoisted(() => ({ prefetch: vi.fn() }));

vi.mock('next/navigation', async importActual => ({
  ...(await importActual<object>()),
  useSelectedLayoutSegment: vi.fn(),
  useRouter: () => router
}));
vi.mock('next/cache', async importActual => ({
  ...(await importActual<object>()),
  navigation: vi.fn(),
  cacheLife: vi.fn()
}));
vi.mock('~/lib/data/season', () => ({ getRace: vi.fn(), getLatestRace: vi.fn() }));
vi.mock('~/lib/data/raceResult', () => ({ getRaceResult: vi.fn() }));
vi.mock('~/lib/data/fastestLaps', () => ({ getFastestLaps: vi.fn() }));
vi.mock('~/lib/data/weekendResults', () => ({ getWeekendResults: vi.fn() }));
vi.mock('~/lib/data/raceStandings', () => ({ getRaceStandings: vi.fn() }));

/* The React Compiler gives these components hooks, so they're called inside one */
const call = <T,>(component: () => T) => renderHook(component).result.current;

/* Runs the tree's async Server Components, as the server would, so jsdom can render it */
const resolve = async (node: ReactNode): Promise<ReactNode> => {
  if (!isValidElement(node)) return node;
  const { type, props } = node as ReactElement<{ children?: ReactNode }>;
  if (typeof type === 'function' && type.constructor.name === 'AsyncFunction') {
    const component = type as (input: object) => Promise<ReactNode>;
    return resolve(await call(() => component(props)));
  }
  const { children } = props;
  if (Array.isArray(children)) {
    return cloneElement(node, undefined, ...(await Promise.all(children.map(resolve))));
  }
  return children === undefined ? node : cloneElement(node, undefined, await resolve(children));
};

const params = (slug = 'abu-dhabi') => Promise.resolve({ year: '2025', slug });

const PAGES = {
  classification: { Page: RacePage, segment: null },
  fastestLaps: { Page: FastestLapsPage, segment: 'fastest-laps' },
  championship: { Page: ChampionshipPage, segment: 'championship' }
};

const renderTab = async (tab: keyof typeof PAGES) => {
  const { Page, segment } = PAGES[tab];
  vi.mocked(useSelectedLayoutSegment).mockReturnValue(segment);
  const props = { params: params() } as never;
  const tree = call(() => ResultLayout({ params: params(), children: Page(props) } as never));
  return render(await resolve(tree), { wrapper: withQueryClient() });
};

const givenRace = (overrides: Partial<Race> = {}) =>
  vi.mocked(getRace).mockResolvedValue(makeRace(overrides));

describe('the race page and its tabs', () => {
  beforeEach(() => {
    vi.mocked(getFastestLaps).mockReset().mockResolvedValue([]);
    vi.mocked(getRaceResult).mockReset().mockResolvedValue(sampleClassification);
    vi.mocked(getRaceStandings).mockReset().mockResolvedValue(sampleStandings);
    vi.mocked(getRace).mockClear();
    vi.mocked(getLatestRace).mockReset().mockResolvedValue(null);
    vi.mocked(cacheLife).mockReset();
    vi.mocked(navigation).mockReset().mockResolvedValue(undefined);
    givenRace();
  });

  // A card's hover prefetch renders up to `navigation()`: the hero, but no result from OpenF1
  it('renders only the hero until the visitor navigates', async () => {
    const { promise, resolve: navigate } = Promise.withResolvers<void>();
    vi.mocked(navigation).mockReturnValue(promise);

    const rendering = renderTab('classification');
    await vi.waitFor(() => expect(getRace).toHaveBeenCalledOnce());
    await new Promise(settle => setTimeout(settle, 10));
    expect(getRace).toHaveBeenCalledOnce();
    expect(getLatestRace).not.toHaveBeenCalled();
    expect(getRaceResult).not.toHaveBeenCalled();

    navigate();
    await rendering;
    expect(screen.getByRole('heading', { name: 'Podium' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Race results' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Classification' })).toBeInTheDocument();
  });

  it.each([
    ['classification', 'Classification'],
    ['fastestLaps', 'Fastest laps'],
    ['championship', 'Championship']
  ] as const)('shows the %s tab under the hero, podium and tab bar', async (tab, label) => {
    await renderTab(tab);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Abu Dhabi Grand Prix');
    expect(screen.getByRole('heading', { name: 'Podium' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Race results' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: label })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('heading', { level: 2, name: label })).toHaveClass('sr-only');
  });

  // Each tab's OpenF1 data is only asked for when it is opened
  it('loads the laps for the Fastest laps tab only', async () => {
    await renderTab('classification');
    expect(getFastestLaps).not.toHaveBeenCalled();
    await renderTab('fastestLaps');
    const { sessionKey, endsAt, qualifyingKey } = makeRace();
    expect(getFastestLaps).toHaveBeenCalledExactlyOnceWith({
      sessionKey,
      endsAt,
      qualifyingKey
    });
  });

  it('loads the standings for the Championship tab only', async () => {
    await renderTab('classification');
    await renderTab('fastestLaps');
    expect(getRaceStandings).not.toHaveBeenCalled();
    await renderTab('championship');
    const { year, sessionKey } = makeRace();
    expect(getRaceStandings).toHaveBeenCalledExactlyOnceWith({ year, sessionKey });
  });

  // The latest race is hourly: read straight, it would make every race page hourly too
  it('reads the built race through a cache that outlasts the hourly latest race', async () => {
    vi.mocked(getLatestRace).mockResolvedValue(makeRace({ year: 2026, slug: 'abu-dhabi' }));
    await renderTab('classification');
    expect(getLatestRace).toHaveBeenCalledOnce();
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith('max');
  });

  it('builds the latest race ahead, and nothing when there is none', async () => {
    vi.mocked(getLatestRace).mockResolvedValue(makeRace({ year: 2026, slug: 'abu-dhabi' }));
    expect(await generateStaticParams()).toEqual([{ year: '2026', slug: 'abu-dhabi' }]);
    expect(cacheLife).toHaveBeenCalledWith('max');

    vi.mocked(getLatestRace).mockResolvedValue(null);
    expect(await generateStaticParams()).toEqual([]);
  });

  // The built race's data tabs give every other race's tabs their skeletons
  it.each([
    {
      race: 'another race',
      slug: 'qatar',
      shells: ['lap-chart', 'tyres', 'fastest-laps', 'compare', 'championship'].map(
        tab => `/races/2025/abu-dhabi/${tab}`
      )
    },
    { race: 'the built race', slug: 'abu-dhabi', shells: [] },
    { race: 'a race when none was built', slug: 'qatar', shells: [], built: null }
  ])('asks the built race for the skeletons of $race', async ({ slug, shells, built }) => {
    vi.mocked(getLatestRace).mockResolvedValue(
      built === null ? null : makeRace({ year: 2025, slug: 'abu-dhabi' })
    );
    givenRace({ slug });
    vi.mocked(useSelectedLayoutSegment).mockReturnValue(null);
    router.prefetch.mockClear();
    const tree = call(() =>
      ResultLayout({ params: params(slug), children: RacePage({ params: params(slug) } as never) })
    );
    render(await resolve(tree), { wrapper: withQueryClient() });
    expect(router.prefetch.mock.calls.map(([href]) => href)).toEqual(shells);
  });

  it('shows the last session run, and no race tabs, before the race', async () => {
    const times = { startsAt: '2025-12-05T09:30:00Z', endsAt: '2025-12-05T10:30:00Z' };
    givenRace({
      status: 'upcoming',
      winner: undefined,
      sessions: [
        { kind: 'practice-1', sessionKey: 1, status: 'finished', ...times },
        { kind: 'race', sessionKey: 9839, status: 'upcoming', ...times }
      ]
    });
    vi.mocked(getWeekendResults).mockResolvedValue({
      'practice-1': [{ ...sampleClassification[0], time: 83.5, gap: null, laps: 21 }]
    });
    await renderTab('classification');
    expect(screen.getByRole('table')).toHaveTextContent('Max Verstappen21 laps1:23.500');
    expect(screen.getByRole('link', { name: 'Practice 1' })).toHaveAttribute(
      'aria-current',
      'page'
    );
    expect(screen.queryByRole('navigation', { name: 'Race results' })).not.toBeInTheDocument();
  });

  // No tabs, so no built race to read
  it('looks up no built race for an unfinished race', async () => {
    givenRace({ status: 'upcoming', winner: undefined });
    await renderTab('classification');
    expect(getLatestRace).not.toHaveBeenCalled();
  });

  // The hourly latest race may only be read inside the long-lived built race cache: each read
  // comes straight after a `cacheLife('max')`, which it uses up
  it('reads the latest race only through the built race', async () => {
    let lifetime: unknown;
    const lifetimes: unknown[] = [];
    vi.mocked(cacheLife).mockImplementation(profile => {
      lifetime = profile;
    });
    vi.mocked(getLatestRace).mockImplementation(async () => {
      lifetimes.push(lifetime);
      lifetime = undefined;
      return makeRace({ year: 2025, slug: 'abu-dhabi' });
    });

    await renderTab('classification');
    await generateStaticParams();

    expect(lifetimes).toEqual(['max', 'max']);
  });

  it('shows an unfinished race with its hero only', async () => {
    givenRace({ status: 'upcoming', winner: undefined });
    await renderTab('classification');
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Race results' })).not.toBeInTheDocument();
    expect(getRaceResult).not.toHaveBeenCalled();
  });

  it.each(['fastestLaps', 'championship'] as const)(
    'sends the %s tab of an unfinished race to the race page',
    async tab => {
      givenRace({ status: 'pending' });
      await expect(renderTab(tab)).rejects.toMatchObject({
        digest: expect.stringContaining(';/races/2025/abu-dhabi;')
      });
    }
  );

  it.each(['classification', 'fastestLaps', 'championship'] as const)(
    'has no %s tab for an unknown race',
    async tab => {
      vi.mocked(getRace).mockResolvedValue(null);
      await expect(renderTab(tab)).rejects.toMatchObject({
        digest: expect.stringContaining('404')
      });
    }
  );

  it('gives each tab its own title and description', async () => {
    const props = { params: params() } as never;
    const metadata = await Promise.all(
      [raceMetadata, fastestLapsMetadata, championshipMetadata].map(generate =>
        call(() => generate(props))
      )
    );
    expect(metadata.map(({ title }) => title)).toEqual([
      'Abu Dhabi Grand Prix 2025',
      'Fastest laps: Abu Dhabi Grand Prix 2025',
      'Championship after the Abu Dhabi Grand Prix 2025'
    ]);
    expect(new Set(metadata.map(({ description }) => description)).size).toBe(3);
  });

  it('keeps the replay outside the tabs’ layout', () => {
    const race = path.resolve(import.meta.dirname, '..');
    expect(existsSync(path.join(race, 'replay', 'page.tsx'))).toBe(true);
    expect(existsSync(path.join(race, 'layout.tsx'))).toBe(false);
  });
});
