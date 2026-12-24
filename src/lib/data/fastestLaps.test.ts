// @vitest-environment node
import { cacheLife } from 'next/cache';
import { getFastestLaps } from './fastestLaps';
import { getRaceLaps, getRaceStints } from './raceData';
import { getRaceResult } from './raceResult';

/*
 * QA: which shared entries the fastest laps read (`final` from `resultMayChange`), and that a
 * failure of one arrives as a new error, so this entry isn't stored holding it
 */
vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock('./raceData', () => ({ getRaceLaps: vi.fn(), getRaceStints: vi.fn() }));
vi.mock('./raceResult', () => ({ getRaceResult: vi.fn() }));

const NOW = Date.parse('2026-12-16T12:00:00Z');
const endedHoursAgo = (hours: number) => new Date(NOW - hours * 60 * 60 * 1000).toISOString();

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  vi.clearAllMocks();
  vi.mocked(getRaceLaps).mockResolvedValue([]);
  vi.mocked(getRaceStints).mockResolvedValue([]);
  vi.mocked(getRaceResult).mockResolvedValue([]);
});

afterEach(() => vi.useRealTimers());

describe('getFastestLaps', () => {
  it.each([
    { hours: 2, final: false },
    { hours: 72 - 1 / 60, final: false },
    // Exactly 3 days: `resultMayChange` turns false
    { hours: 72, final: true },
    { hours: 96, final: true }
  ])(
    'reads laps and stints with final $final $hours h after the race',
    async ({ hours, final }) => {
      await getFastestLaps({ sessionKey: 9839, endsAt: endedHoursAgo(hours), qualifyingKey: null });

      expect(getRaceLaps).toHaveBeenCalledExactlyOnceWith({ sessionKey: 9839, final });
      expect(getRaceStints).toHaveBeenCalledExactlyOnceWith({ sessionKey: 9839, final });
    }
  );

  it.each([
    { name: 'laps', get: getRaceLaps },
    { name: 'stints', get: getRaceStints }
  ])('fails with a new error when the shared $name fail', async ({ name, get }) => {
    const nested = new Error('OpenF1 responded 503');
    vi.mocked(get).mockRejectedValueOnce(nested);

    const error = await getFastestLaps({
      sessionKey: 9839,
      endsAt: endedHoursAgo(96),
      qualifyingKey: null
    }).catch((thrown: unknown) => thrown);

    expect(error).toMatchObject({ message: `Fastest laps 9839: ${name} failed`, cause: nested });
    expect(cacheLife).not.toHaveBeenCalled();
  });
});
