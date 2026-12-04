// @vitest-environment node
import { cacheLife, cacheTag } from 'next/cache';
import { openingLapExcerpt } from '~/lib/replay';
import { getOpeningLap } from './openingLap';
import { getReplayTimeline } from './replay';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock('./replay', () => ({ getReplayTimeline: vi.fn() }));

beforeEach(() => {
  vi.clearAllMocks();
});

describe('getOpeningLap', () => {
  it('cuts the opening lap from a built timeline and keeps it for good', async () => {
    vi.mocked(getReplayTimeline).mockResolvedValue({ ok: true, timeline: sampleTimeline });

    expect(await getOpeningLap(42)).toEqual(openingLapExcerpt(sampleTimeline));
    expect(vi.mocked(getReplayTimeline)).toHaveBeenCalledWith(42);
    expect(vi.mocked(cacheTag)).toHaveBeenCalledWith('replay-42');
    expect(vi.mocked(cacheLife)).toHaveBeenLastCalledWith('max');
  });

  it.each(['not-found', 'not-finished', 'unavailable', 'failed'] as const)(
    'is null for an hour when the timeline is %s',
    async reason => {
      vi.mocked(getReplayTimeline).mockResolvedValue({ ok: false, reason });

      expect(await getOpeningLap(42)).toBeNull();
      expect(vi.mocked(cacheLife)).toHaveBeenLastCalledWith('hours');
    }
  );
});
