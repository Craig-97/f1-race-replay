// @vitest-environment node
import { partAt, timeLeft } from '~/lib/qualifying/clock';
import { qualifyingTowerAt } from '~/lib/qualifying/tower';
import { decodeTimeline } from '~/lib/replay';
import { isQualifying } from '~/lib/season';
import {
  committedReplayKeys,
  getCommittedReplay,
  getCommittedResults,
  getCommittedWeekend
} from './committedRaces';
import { getFinishedSeason, raceDataSeasons } from './finishedSeasons';

/*
 * Every committed qualifying replay against the official times its result page shows, which were
 * asked for on their own
 */
vi.unmock('~/lib/data/committedRaces');

const keys = new Set(committedReplayKeys());
const sessions = raceDataSeasons()
  .flatMap(year => getFinishedSeason(year)!)
  .flatMap(race =>
    race.sessions
      .filter(({ kind, sessionKey }) => isQualifying(kind) && keys.has(sessionKey))
      .map(({ kind, sessionKey }) => ({
        name: `${race.year} ${race.name} ${kind}`,
        sessionKey,
        official:
          (kind === 'qualifying'
            ? getCommittedResults(race.sessionKey).qualifying
            : getCommittedWeekend(race.sessionKey)?.['sprint-qualifying']) ?? []
      }))
  )
  .filter(({ official }) => official.length > 0);

const CLOCK_SLACK_S = 5;

const load = (sessionKey: number) => {
  const timeline = decodeTimeline(getCommittedReplay(sessionKey)!);
  return { timeline, qualifying: timeline.qualifying! };
};

describe('the committed qualifying replays', () => {
  it('are there, with their official results', () => {
    expect(sessions.length).toBeGreaterThan(0);
  });

  it('end every part in the official order, with the official times', () => {
    const wrong = sessions.flatMap(({ name, sessionKey, official }) => {
      const { timeline, qualifying } = load(sessionKey);
      return qualifying.parts.flatMap(({ settled, end }, part) => {
        const timed = official
          .filter(({ times }) => times[part] !== null)
          .map(row => ({ driver: row.driverNumber, best: Math.round(row.times[part]! * 1000) }));
        const inOrder = part < 2 ? timed.toSorted((a, b) => a.best - b.best) : timed;
        const expected = inOrder.map(({ driver, best }) => `${driver} ${best}`).join();
        return [settled / 10, end / 10 - 0.1].flatMap(time => {
          const drivers = new Set(timed.map(({ driver }) => driver));
          const shown = qualifyingTowerAt(timeline, time)
            .rows.filter(({ driver }) => drivers.has(driver))
            .map(({ driver, best }) => `${driver} ${best}`)
            .join();
          return shown === expected ? [] : [`${name} part ${part + 1} at ${time}`];
        });
      });
    });
    expect(wrong).toEqual([]);
  });

  it('mark a car that broke down or crashed as out, whether or not its driver has a result', () => {
    // Melbourne 2026: no result. Monaco 2025: after the Q1 flag, and through to Q2
    const stopped = { 11230: [3], 9975: [12, 63] };
    for (const [key, drivers] of Object.entries(stopped)) {
      if (!keys.has(Number(key))) continue;
      expect(
        load(Number(key))
          .qualifying.stopped.map(([, driver]) => driver)
          .toSorted((a, b) => a - b)
      ).toEqual(drivers);
    }
  });

  it('have no car as out that goes on setting times', () => {
    const wrong = sessions.flatMap(({ name, sessionKey }) => {
      const { stopped, times } = load(sessionKey).qualifying;
      return stopped
        .filter(([from, driver]) =>
          times.some(([at, own, best]) => own === driver && best !== null && at > from + 1200)
        )
        .map(([, driver]) => `${name}: ${driver}`);
    });
    expect(wrong).toEqual([]);
  });

  it('go straight from part to part, and stop the clock for a red flag', () => {
    const wrong = sessions.flatMap(({ name, sessionKey }) => {
      const { timeline, qualifying } = load(sessionKey);
      const { parts } = qualifying;
      const problems = parts.flatMap((part, index) => {
        const from = index === 0 ? 0 : parts[index - 1].end;
        const gaps = part.start - from > 60 || partAt(qualifying, from / 10) !== index;
        const stops = part.stops.flatMap(([stop, go]) =>
          timeLeft(part, stop / 10) === timeLeft(part, go / 10) ? [] : ['clock ran under red']
        );
        // Just before the flag, all of the part's time has been used
        const over = timeLeft(part, part.flag / 10 - 0.1);
        return [
          ...(gaps ? [`a break before part ${index + 1}`] : []),
          ...(part.chequered && over > CLOCK_SLACK_S ? [`${over} s left at the flag`] : []),
          ...stops
        ];
      });
      const ends = parts.at(-1)!.end === timeline.duration * 10 ? [] : ['more after Q3'];
      return [...problems, ...ends].map(problem => `${name}: ${problem}`);
    });
    expect(wrong).toEqual([]);
  });
});
