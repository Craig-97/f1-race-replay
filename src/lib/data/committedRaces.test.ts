// @vitest-environment node
import fs from 'node:fs';
import path from 'node:path';
import { cacheLife } from 'next/cache';
import { REPLAY_VERSION } from '~/lib/replay';
import { Race } from '~/lib/season';
import { committedReplayKeys, getCommittedReplay, getCommittedResults } from './committedRaces';
import { getFastestLaps } from './fastestLaps';
import { getOpeningLap } from './openingLap';
import { getRaceResult } from './raceResult';
import { getRaceStandings } from './raceStandings';
import { getReplayTimeline } from './replay';
import seasons from '~/data/seasons.json';

/*
 * The committed races (src/data/races) and the getters that answer from them. `fetch` rejects in
 * tests, so an answer here is proof that no OpenF1 request was needed.
 */
vi.unmock('~/lib/data/committedRaces');
vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));

const DIR = path.join(process.cwd(), 'src/data/races');
const finished = (Object.values(seasons).flat() as unknown as Race[]).filter(
  race => race.status === 'finished'
);
const abuDhabi = finished.find(race => race.year === 2025 && race.slug === 'abu-dhabi')!;

describe('the committed races', () => {
  // `npm run data:races` writes what's missing. A `REPLAY_VERSION` bump fails this until it has
  // run: without the new files every replay is a slow first build again
  it('hold the replay of every finished race of a committed season', () => {
    const keys = new Set(committedReplayKeys());
    const missing = finished.filter(race => !keys.has(race.sessionKey));
    expect(missing.map(race => `${race.year} ${race.slug} ${race.sessionKey}`)).toEqual([]);
  });

  it('hold only replays of the version the player reads', () => {
    const old = fs
      .readdirSync(DIR)
      .filter(file => file.endsWith('.br') && !file.endsWith(`.v${REPLAY_VERSION}.br`));
    expect(old).toEqual([]);
  });

  it.each(finished.map(race => [`${race.year} ${race.slug}`, race] as const))(
    'agree with the calendar about %s',
    (_name, race) => {
      const replay = getCommittedReplay(race.sessionKey)!;
      const { classification } = getCommittedResults(race.sessionKey);

      expect(replay).toMatchObject({ version: REPLAY_VERSION, sessionKey: race.sessionKey });
      const [first] = classification!;
      expect(first).toMatchObject({ position: 1, code: race.winner!.code });
      expect(replay.classification[0]).toMatchObject({ driver: first.driverNumber, position: 1 });
      expect(replay.drivers.length).toBeGreaterThanOrEqual(18);
    }
  );

  it('have nothing for a race without files', () => {
    expect(getCommittedReplay(1)).toBeUndefined();
    expect(getCommittedResults(1)).toEqual({});
  });
});

describe('a committed race', () => {
  it('is answered from its files alone, setting no cache lifetime', async () => {
    const { sessionKey, year, endsAt } = abuDhabi;
    const committed = getCommittedResults(sessionKey);

    expect(await getReplayTimeline(sessionKey)).toEqual({
      ok: true,
      timeline: getCommittedReplay(sessionKey),
      partial: false
    });
    expect((await getOpeningLap(sessionKey))?.sessionKey).toBe(sessionKey);
    expect(await getRaceResult({ sessionKey, endsAt })).toEqual(committed.classification);
    expect(await getFastestLaps({ sessionKey, endsAt })).toEqual(committed.fastestLaps);
    expect(await getRaceStandings({ year, sessionKey })).toEqual(committed.standings);
    expect(cacheLife).not.toHaveBeenCalled();
  });
});
