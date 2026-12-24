import { getLatestSprint, getSeasonStats } from '~/lib/data';
import { getRace } from '~/lib/data/season';
import {
  generateMetadata as sprintMetadata,
  generateStaticParams as sprintParams
} from './[slug]/sprint/replay/page';
import {
  generateMetadata as driverMetadata,
  generateStaticParams as driverParams
} from './drivers/[driver]/page';
import { generateMetadata as standingsMetadata } from './standings/page';
import { makeRace } from '~/test/races';
import { sampleSeason } from '~/test/seasonStats';

vi.mock('~/lib/data/season', () => ({
  getRace: vi.fn(),
  getLatestSprint: vi.fn(),
  getSeasonYears: vi.fn(async () => [2025, 2026, 2027])
}));
vi.mock('~/lib/data/seasonStats', () => ({
  getSeasonStats: vi.fn(async (year: number) => (year === 2026 ? sampleSeason : null))
}));

const props = (params: object) => ({ params: Promise.resolve(params) }) as never;

const sprint = {
  sessionKey: 5,
  qualifyingKey: null,
  startsAt: '2025-11-29T14:00:00Z',
  endsAt: '2025-11-29T15:00:00Z',
  localDate: '2025-11-29',
  status: 'finished' as const
};

describe('the season pages', () => {
  it('titles a season we show, and no other', async () => {
    expect((await standingsMetadata(props({ year: '2026' }))).title).toBe('2026 Standings');
    expect(await standingsMetadata(props({ year: '1999' }))).toEqual({});
    expect(await standingsMetadata(props({ year: '02026' }))).toEqual({});
  });

  it('titles a driver by code in any case, and nothing for an unknown one', async () => {
    expect((await driverMetadata(props({ year: '2026', driver: 'HAD' }))).title).toBe(
      'Isack Hadjar 2026'
    );
    expect(await driverMetadata(props({ year: '2026', driver: 'zzz' }))).toEqual({});
    vi.mocked(getSeasonStats).mockClear();
    expect(await driverMetadata(props({ year: '1999', driver: 'had' }))).toEqual({});
    expect(getSeasonStats).not.toHaveBeenCalled();
  });

  it('builds the drivers of the newest season with a race run', async () => {
    expect(await driverParams()).toEqual([
      { year: '2026', driver: 'ver' },
      { year: '2026', driver: 'had' }
    ]);
  });
});

describe('the sprint replay page', () => {
  it('is for a finished sprint only', async () => {
    const page = props({ year: '2025', slug: 'qatar' });
    vi.mocked(getRace).mockResolvedValue(makeRace({ name: 'Qatar Grand Prix', sprint }));
    expect((await sprintMetadata(page)).title).toBe('Replay: Qatar Grand Prix Sprint 2025');
    vi.mocked(getRace).mockResolvedValue(makeRace());
    expect(await sprintMetadata(page)).toEqual({});
    vi.mocked(getRace).mockResolvedValue(makeRace({ sprint: { ...sprint, status: 'upcoming' } }));
    expect(await sprintMetadata(page)).toEqual({});
  });

  it('builds the latest sprint’s page, if there is one', async () => {
    vi.mocked(getLatestSprint).mockResolvedValue(makeRace({ slug: 'qatar', sprint }));
    expect(await sprintParams()).toEqual([{ year: '2025', slug: 'qatar' }]);
    vi.mocked(getLatestSprint).mockResolvedValue(null);
    expect(await sprintParams()).toEqual([]);
  });
});
