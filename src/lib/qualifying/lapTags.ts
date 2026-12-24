import { DecodedTimeline, DriverLaps, LapRow } from '~/lib/replay';
import { qualifyingOf } from './clock';

/* A driver's laps with those out of the garage marked, and those deleted by `time` (seconds) */
export const withLapTags = (
  laps: DriverLaps,
  { timeline, driver, time }: { timeline: DecodedTimeline; driver: number; time: number }
): DriverLaps => {
  const { deleted, outLaps } = qualifyingOf(timeline);
  const tagged = (row: LapRow): LapRow => {
    const isDeleted = deleted.some(
      ([at, own, lap, until]) =>
        own === driver && lap === row.lap && at <= time * 10 && time * 10 < (until ?? Infinity)
    );
    if (isDeleted) return { ...row, tag: 'deleted' };
    const isOut = outLaps.some(([own, lap]) => own === driver && lap === row.lap);
    return isOut ? { ...row, tag: 'out' } : row;
  };
  return { ...laps, live: laps.live && tagged(laps.live), laps: laps.laps.map(tagged) };
};
