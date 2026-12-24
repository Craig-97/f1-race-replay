// @vitest-environment node
import fs from 'node:fs';
import path from 'node:path';
import { cacheLife } from 'next/cache';
import { qualifyingTowerAt } from '~/lib/qualifying';
import { decodeTimeline, REPLAY_VERSION } from '~/lib/replay';
import { isQualifying, replaySessions, weekendRaces } from '~/lib/season';
import { rankQualifying } from './buildQualifying';
import {
  committedReplayKeys,
  getCommittedReplay,
  getCommittedResults,
  getCommittedWeekend
} from './committedRaces';
import { getFastestLaps } from './fastestLaps';
import { getFinishedSeason, raceDataSeasons } from './finishedSeasons';
import { getLapHistory } from './lapHistory';
import { getOpeningLap } from './openingLap';
import { getQualifying } from './qualifying';
import { getRaceResult } from './raceResult';
import { getRaceStandings } from './raceStandings';
import { getReplayTimeline } from './replay';
import { getSeasonStats } from './seasonStats';
import seasons from '~/data/seasons.json';
import { raceInvariantProblems } from '~/test/raceInvariants';

/*
 * The committed races (src/data/races) and the getters that answer from them. `fetch` rejects in
 * tests, so an answer here is proof that no OpenF1 request was needed.
 */
vi.unmock('~/lib/data/committedRaces');
vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));

const DIR = path.join(process.cwd(), 'src/data/races');
// The Grands Prix and the sprints
const finished = raceDataSeasons()
  .flatMap(year => getFinishedSeason(year)!)
  .flatMap(weekendRaces)
  .filter(race => race.status === 'finished');
// Races OpenF1 has too little of to replay, so only their results are committed. 2026 Monaco: its
// car positions stop 1 h 26 min before the race ends
const NO_REPLAY = new Set([11299]);
// Weekends with a session OpenF1 has no result for, so they're asked for weekly instead. 2026 Las
// Vegas: Practice 1 was so wet that nobody set a time
const NO_WEEKEND = new Set([11420]);
const replayable = finished.filter(race => !NO_REPLAY.has(race.sessionKey));
// 2025 Azerbaijan: OpenF1 has no laps of it
const NO_QUALIFYING_REPLAY = new Set([9900]);
const qualifyings = raceDataSeasons()
  .flatMap(year => getFinishedSeason(year)!)
  .flatMap(replaySessions)
  .filter(({ kind, race }) => isQualifying(kind) && race.status === 'finished')
  .map(({ race }) => race)
  .filter(({ sessionKey }) => !NO_QUALIFYING_REPLAY.has(sessionKey));
const sprints = new Set(finished.flatMap(({ sprint }) => sprint?.sessionKey ?? []));
const abuDhabi = finished.find(race => race.year === 2025 && race.slug === 'abu-dhabi')!;

describe('the committed races', () => {
  // `npm run data:races` writes what's missing. A `REPLAY_VERSION` bump fails this until it has
  // run: without the new files every replay is a slow first build again
  it('hold the replay of every finished race and sprint of the last three seasons', () => {
    const newest = Object.keys(seasons).map(Number).toSorted().slice(-3);
    expect(raceDataSeasons().toReversed()).toEqual(newest);

    const keys = new Set(committedReplayKeys());
    const missing = replayable.filter(race => !keys.has(race.sessionKey));
    expect(missing.map(race => `${race.year} ${race.name} ${race.sessionKey}`)).toEqual([]);
  });

  it('hold the replay of every qualifying and sprint qualifying, ending in its result', () => {
    const keys = new Set(committedReplayKeys());
    const missing = qualifyings.filter(({ sessionKey }) => !keys.has(sessionKey));
    expect(missing.map(race => `${race.year} ${race.name} ${race.sessionKey}`)).toEqual([]);

    const wrong = qualifyings.flatMap(({ sessionKey, year, name }) => {
      const timeline = decodeTimeline(getCommittedReplay(sessionKey)!);
      const { parts, results } = timeline.qualifying!;
      const order = qualifyingTowerAt(timeline, timeline.duration).rows.map(({ driver }) => driver);
      const isRight =
        parts.length === 3 &&
        order.slice(0, results.length).join() === results.map(([driver]) => driver).join();
      return isRight ? [] : [`${year} ${name} ${sessionKey}`];
    });
    expect(wrong).toEqual([]);
  });

  it('hold no other files: not an older version, nor a dropped season', () => {
    const known = new Set([
      ...qualifyings.map(({ sessionKey }) => `${sessionKey}.v${REPLAY_VERSION}.br`),
      ...finished.flatMap(({ sessionKey }) => [
        `${sessionKey}.json`,
        `${sessionKey}.v${REPLAY_VERSION}.br`,
        ...(sprints.has(sessionKey) ? [] : [`${sessionKey}.weekend.json`])
      ])
    ]);
    expect(fs.readdirSync(DIR).filter(file => !known.has(file))).toEqual([]);
  });

  it('hold the practice and sprint qualifying of every weekend, each with a quickest driver', () => {
    const missing = finished
      .filter(race => !sprints.has(race.sessionKey) && !NO_WEEKEND.has(race.sessionKey))
      .filter(({ sessionKey, sessions }) => {
        const kinds = sessions
          .map(({ kind }) => kind)
          .filter(kind => kind.startsWith('practice-') || kind === 'sprint-qualifying');
        const weekend: Partial<Record<string, { position: number | null }[]>> =
          getCommittedWeekend(sessionKey) ?? {};
        return !kinds.every(kind => weekend[kind]?.[0]?.position === 1);
      });
    expect(missing.map(race => `${race.year} ${race.name} ${race.sessionKey}`)).toEqual([]);
  });

  it.each(replayable.map(race => [`${race.year} ${race.name}`, race] as const))(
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

  // OpenF1 dates their lap 1 from the restart. Built from that, every car followed the average lap
  // pace instead of its own position
  it.each([
    ['Japan', 9496],
    ['Monaco', 9523]
  ])('replay 2024 %s from its start, through the lap-1 red flag', (_race, sessionKey) => {
    const replay = getCommittedReplay(sessionKey)!;
    const [[from, to, kind]] = replay.trackStatus;

    expect(kind).toBe('red');
    // Under a minute and a half after the start, for over 15 minutes (tenths of a second)
    expect(from).toBeLessThan(900);
    expect(to - from).toBeGreaterThan(9000);
    expect(replay.positionQuality).toBe('good');
    expect(raceInvariantProblems(replay)).toEqual([]);
  });

  it('agree with how qualifying is ranked now', () => {
    const outdated = finished.filter(({ sessionKey, year }) => {
      const { qualifying } = getCommittedResults(sessionKey);
      return (
        qualifying &&
        JSON.stringify(rankQualifying(qualifying, { year })) !== JSON.stringify(qualifying)
      );
    });
    expect(outdated.map(race => `${race.year} ${race.name}`)).toEqual([]);
  });

  // Tyres and the lap chart are drawn from these
  it('have laps for every car classified, disqualified ones too, in stints of a lap or more', () => {
    const problems = finished.flatMap(({ sessionKey, year, name }) => {
      const { classification, laps } = getCommittedResults(sessionKey);
      if (!laps) return [];
      const ran = new Map(laps.drivers.map(driver => [driver.driverNumber, driver]));
      return classification!.flatMap(({ driverNumber, code, status, laps: done }) => {
        const own = ran.get(driverNumber);
        const lost = !own && (done > 0 || status === 'dsq');
        const empty = own?.stints.some(({ firstLap, lastLap }) => lastLap < firstLap);
        return [
          ...(lost ? [`${year} ${name}: no laps for ${code}`] : []),
          ...(empty ? [`${year} ${name}: empty stint for ${code}`] : [])
        ];
      });
    });
    expect(problems).toEqual([]);
  });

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
    expect(await getRaceResult({ sessionKey, endsAt, qualifyingKey: null })).toEqual(
      committed.classification
    );
    expect(await getFastestLaps({ sessionKey, endsAt, qualifyingKey: null })).toEqual(
      committed.fastestLaps
    );
    expect(await getRaceStandings({ year, sessionKey })).toEqual(committed.standings);
    expect(await getQualifying({ sessionKey, endsAt, qualifyingKey: 1 })).toEqual(
      committed.qualifying
    );
    expect(await getLapHistory({ sessionKey, endsAt, qualifyingKey: 1 })).toEqual(committed.laps);
    expect((await getSeasonStats(year))?.rounds).toHaveLength(24);
    expect(cacheLife).not.toHaveBeenCalled();
  });
});
