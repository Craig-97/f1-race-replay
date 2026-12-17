// @vitest-environment node
import { decodeTimeline, DecodedTimeline, ReplayTimeline } from '~/lib/replay';
import { getReplayTimeline } from './replay';
import { stubOpenF1 } from '~/test/openf1Stub';
import { raceInvariantProblems } from '~/test/raceInvariants';

/*
 * The real-race check (TS-01) over a timeline built end to end: the synthetic replay race served
 * as raw OpenF1 rows, through the real client, Zod, the shared getters and the builder. A
 * recorded red-flagged race runs the same check in `redFlagRace.test.ts` (DC-04).
 */
vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
// The app's 30-a-minute throttle would make each build wait
vi.mock('~/lib/openf1/throttle', () => ({
  createThrottle:
    () =>
    <T>(task: () => Promise<T>) =>
      task()
}));

// Abu Dhabi 2025, long settled
const SESSION_KEY = 9839;

const built = async (): Promise<ReplayTimeline> => {
  const result = await getReplayTimeline(SESSION_KEY);
  if (!result.ok) throw new Error(`Replay not built: ${result.reason}`);
  return result.timeline;
};

/* A decoded copy to break one rule in */
const decodedCopy = async (): Promise<DecodedTimeline> =>
  structuredClone(decodeTimeline(await built()));

describe('the real-race check over the fixture race', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.parse('2026-12-16T12:00:00Z'));
    vi.stubGlobal('fetch', stubOpenF1().fetch);
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('builds a replay that passes every check', async () => {
    const timeline = await built();

    expect(timeline.sessionKey).toBe(SESSION_KEY);
    expect(timeline.drivers).toHaveLength(3);
    expect(raceInvariantProblems(timeline)).toEqual([]);
  });

  it('catches a car going backwards', async () => {
    const timeline = await decodedCopy();
    const series = timeline.progress[1];
    series[40] = series[39] - 50;

    expect(raceInvariantProblems(timeline)).toContainEqual(
      expect.stringMatching(/^car 1 goes back/)
    );
  });

  it('catches a lap that starts away from the line', async () => {
    const timeline = await decodedCopy();
    timeline.laps[1][1] += 5;

    expect(raceInvariantProblems(timeline)).toContainEqual(
      expect.stringMatching(/^car 1 starts lap 2 \d+ m from the line/)
    );
  });

  it("skips lap starts on a replay the app already rates 'approximate'", async () => {
    const timeline = await decodedCopy();
    timeline.laps[1][1] += 5;
    timeline.positionQuality = 'approximate';

    expect(raceInvariantProblems(timeline)).toEqual([]);
  });

  it('catches two running cars reporting the same place for long', async () => {
    const timeline = await decodedCopy();
    // Car 3 claims P1 alongside car 1 from 12 s after lights out, and never gives it back
    const from = Math.ceil(timeline.lightsOut) + 12;
    const { times, positions } = timeline.positions[3];
    const kept = times.filter(time => time < from).length;
    timeline.positions[3] = {
      times: [...times.slice(0, kept), from],
      positions: [...positions.slice(0, kept), 1]
    };

    expect(raceInvariantProblems(timeline)).toContainEqual(
      expect.stringMatching(/^cars \d, \d report P1 from/)
    );
  });

  it('lets two cars share a place briefly, as OpenF1 reports car by car', async () => {
    const timeline = await decodedCopy();
    const from = Math.ceil(timeline.lightsOut) + 12;
    const { times, positions } = timeline.positions[3];
    const index = times.findLastIndex(time => time <= from);
    // P1 for 3 s, then back to its own place
    timeline.positions[3] = {
      times: [...times.slice(0, index + 1), from, from + 3, ...times.slice(index + 1)],
      positions: [
        ...positions.slice(0, index + 1),
        1,
        positions[index],
        ...positions.slice(index + 1)
      ]
    };

    expect(raceInvariantProblems(timeline)).toEqual([]);
  });
});
