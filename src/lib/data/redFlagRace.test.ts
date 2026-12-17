// @vitest-environment node
import { decodeTimeline } from '~/lib/replay';
import { getReplayTimeline } from './replay';
import redFlagRace from '~/test/fixtures/redFlagRace.json';
import { RecordedRace, stubRecordedRace } from '~/test/openf1Stub';
import { raceInvariantProblems } from '~/test/raceInvariants';

/*
 * DC-04: the real-race check over a red flag, with OpenF1's own data. São Paulo 2023 (recorded by
 * `scripts/data/redFlagFixture.mts`): the red flag came out on lap 2, the cars went through the
 * pit lane and waited there 25 minutes, then restarted from the grid. Trimmed to five cars and
 * the leader's first 10 laps, built end to end through the real client, Zod and the builder.
 */
vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
// The app's 30-a-minute throttle would make each build wait
vi.mock('~/lib/openf1/throttle', () => ({
  createThrottle:
    () =>
    <T>(task: () => Promise<T>) =>
      task()
}));

const race = redFlagRace as RecordedRace;
// Albon, out at turn 1 before the red flag, and Leclerc, who crashed on the way to the grid
const LAP_ONE_RETIREMENT = 23;
const NON_STARTER = 16;

const built = async () => {
  const result = await getReplayTimeline(race.sessionKey);
  if (!result.ok) throw new Error(`Replay not built: ${result.reason}`);
  return result.timeline;
};

describe('the real-race check over a red-flagged race', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.parse('2026-12-16T12:00:00Z'));
    vi.stubGlobal('fetch', stubRecordedRace(race).fetch);
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('builds the race with its red flag, rating the location good', async () => {
    const timeline = await built();

    expect(timeline.drivers.map(driver => driver.number)).toEqual([1, 4, 14, 16, 23]);
    // 17:06:35 to the track clear at 17:27:51, in tenths from t0 (17:03:12.8)
    expect(timeline.trackStatus.filter(([, , kind]) => kind === 'red')).toEqual([
      [2022, 14782, 'red']
    ]);
    // So the lap-start check runs too
    expect(timeline.positionQuality).toBe('good');
  });

  it('passes every check, through the red flag and the restart', async () => {
    expect(raceInvariantProblems(await built())).toEqual([]);
  });

  it('holds the cars still while they wait in the pit lane', async () => {
    const { progress, trackStatus } = decodeTimeline(await built());
    const { from, to } = trackStatus.find(span => span.kind === 'red')!;

    for (const driver of [1, 4, 14]) {
      // From five minutes after the flag, once every car has reached its place in the lane; under
      // 5 m is position noise (`MOVING_METRES` in driverProgress.ts)
      const parked = progress[driver].slice(Math.ceil(from) + 300, Math.floor(to));
      expect(Math.max(...parked) - Math.min(...parked)).toBeLessThan(5);
    }
  });

  it('builds from the recorded session only, without reaching OpenF1', async () => {
    const stub = stubRecordedRace(race);
    vi.stubGlobal('fetch', stub.fetch);

    await built();

    expect(stub.urls.length).toBeGreaterThan(0);
    for (const url of stub.urls) expect(url).toContain(`session_key=${race.sessionKey}`);
  });

  // Albon stopped at turn 1 on lap 1: he never reaches the line again, nor the restart
  it('ends the lap-1 retirement on lap 1, before the restart', async () => {
    const { progress, trackStatus, laps } = decodeTimeline(await built());
    const { to } = trackStatus.find(span => span.kind === 'red')!;
    const albon = progress[LAP_ONE_RETIREMENT];

    expect(laps[LAP_ONE_RETIREMENT]).toHaveLength(1);
    expect(albon.length).toBeLessThan(to);
    // Interlagos is 4.3 km
    expect(Math.max(...albon.filter(Number.isFinite))).toBeLessThan(4309);
  });

  it("answers OpenF1's No results found for anything but the recorded race", async () => {
    const { fetch } = stubRecordedRace(race);
    const base = 'https://api.openf1.org/v1';

    for (const url of [
      `${base}/laps?session_key=${race.sessionKey + 1}`,
      `${base}/sessions?session_key=${race.sessionKey}`,
      `${base}/laps?meeting_key=1`
    ]) {
      const response = await fetch(url);
      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({ detail: 'No results found.' });
    }
    await expect(fetch('https://example.com/laps')).rejects.toThrow('Not OpenF1');
  });

  it('starts lap 1 at lights out for cars OpenF1 lists from the restart', async () => {
    const { laps, lightsOut, progress } = decodeTimeline(await built());

    expect(laps[LAP_ONE_RETIREMENT]).toEqual([lightsOut]);
    expect(laps[NON_STARTER]).toEqual([lightsOut]);
    // Albon is on the map until he stops at turn 1; Leclerc never is
    expect(progress[LAP_ONE_RETIREMENT].length).toBeGreaterThan(lightsOut);
    expect(progress[NON_STARTER]).toHaveLength(0);
  });
});
