import { existsSync } from 'node:fs';
import path from 'node:path';
import { cloneElement, isValidElement, ReactElement, ReactNode } from 'react';
import { navigation } from 'next/cache';
import { useSelectedLayoutSegment } from 'next/navigation';
import { render, renderHook, screen } from '@testing-library/react';
import { getFastestLaps } from '~/lib/data/fastestLaps';
import { getRaceResult } from '~/lib/data/raceResult';
import { getRaceStandings } from '~/lib/data/raceStandings';
import { getLatestRace, getRace } from '~/lib/data/season';
import { Race } from '~/lib/season';
import ChampionshipPage, { generateMetadata as championshipMetadata } from './championship/page';
import FastestLapsPage, { generateMetadata as fastestLapsMetadata } from './fastest-laps/page';
import ResultLayout from './layout';
import RacePage, { generateMetadata as raceMetadata } from './page';
import { withQueryClient } from '~/test/queryClient';
import { makeRace, sampleClassification } from '~/test/races';
import { sampleStandings } from '~/test/standings';

vi.mock('next/navigation', async importActual => ({
  ...(await importActual<object>()),
  useSelectedLayoutSegment: vi.fn(),
  useRouter: () => ({ prefetch: vi.fn() })
}));
vi.mock('next/cache', async importActual => ({
  ...(await importActual<object>()),
  navigation: vi.fn()
}));
vi.mock('~/lib/data/season', () => ({ getRace: vi.fn(), getLatestRace: vi.fn() }));
vi.mock('~/lib/data/raceResult', () => ({ getRaceResult: vi.fn() }));
vi.mock('~/lib/data/fastestLaps', () => ({ getFastestLaps: vi.fn() }));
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
    vi.mocked(getLatestRace).mockClear();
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
    const { sessionKey, endsAt } = makeRace();
    expect(getFastestLaps).toHaveBeenCalledExactlyOnceWith({ sessionKey, endsAt });
  });

  it('loads the standings for the Championship tab only', async () => {
    await renderTab('classification');
    await renderTab('fastestLaps');
    expect(getRaceStandings).not.toHaveBeenCalled();
    await renderTab('championship');
    const { year, sessionKey } = makeRace();
    expect(getRaceStandings).toHaveBeenCalledExactlyOnceWith({ year, sessionKey });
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
