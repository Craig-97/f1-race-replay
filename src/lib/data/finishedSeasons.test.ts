// @vitest-environment node
import { FIRST_SEASON, Race, seasonIsFinal } from '~/lib/season';
import { getFinishedSeason } from './finishedSeasons';
import seasons from '~/data/seasons.json';

vi.mock('server-only', () => ({}));

// The committed file itself: the app trusts it, so it must hold only finished seasons
const entries = Object.entries(seasons as unknown as Record<string, Race[]>);

describe('src/data/seasons.json', () => {
  it('holds only years from the first season to the current one', () => {
    const years = entries.map(([year]) => Number(year));
    expect(years.length).toBeGreaterThan(0);
    for (const year of years) {
      expect(year).toBeGreaterThanOrEqual(FIRST_SEASON);
      expect(year).toBeLessThanOrEqual(new Date().getUTCFullYear());
    }
  });

  it.each(entries)('%s is final, and every race belongs to its year', (year, races) => {
    expect(seasonIsFinal(races, Date.now())).toBe(true);
    for (const race of races) expect(race.year).toBe(Number(year));
  });

  it.each(entries)('%s has the Race shape: rounds, slugs and winners', (_, races) => {
    const ran = races.filter(race => race.status === 'finished');
    expect(ran.map(race => race.round)).toEqual(ran.map((_, index) => index + 1));
    for (const race of ran) {
      expect(race.slug).toMatch(/^[a-z0-9-]+$/);
      expect(race.winner).toEqual({
        code: expect.any(String),
        name: expect.any(String),
        teamColour: expect.stringMatching(/^#[0-9A-F]{6}$/i)
      });
      expect(Number.isNaN(Date.parse(race.endsAt))).toBe(false);
    }
    for (const race of races.filter(race => race.status === 'cancelled')) {
      expect(race).toMatchObject({ round: null, slug: null });
    }
  });

  it('has each session key once', () => {
    const keys = entries.flatMap(([, races]) => races.map(race => race.sessionKey));
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe('getFinishedSeason', () => {
  it('returns a committed season, and undefined for any other year', () => {
    expect(getFinishedSeason(FIRST_SEASON)?.[0]).toMatchObject({ year: FIRST_SEASON, round: 1 });
    expect(getFinishedSeason(new Date().getUTCFullYear() + 1)).toBeUndefined();
    expect(getFinishedSeason(1999)).toBeUndefined();
  });
});
