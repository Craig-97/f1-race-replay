import { TrackShape } from '~/lib/track';
import { deltaDecode, deltaEncode } from './encode';
import { ReplayTimeline } from './types';

/* Seconds the excerpt starts before lights out, and runs on after the leader starts lap 2 */
const LEAD_IN = 3;
const LAP_TWO_TAIL = 2;
/* Bounds the payload when lap 1 runs long (a red flag) or no lap 2 start is known */
const MAX_AFTER_LIGHTS_OUT = 150;
/* The excerpt keeps every fourth outline point: a 20 m step, about 1 px off at the preview's size */
const POINT_STRIDE = 4;

type Timed<K extends 'positions' | 'pits' | 'trackStatus'> = ReplayTimeline[K][number];

/* The span [from, to] (tenths) cut to the window [start, end], or null when they don't overlap */
const clip = (
  [from, to]: [number, number],
  { start, end }: { start: number; end: number }
): [number, number] | null => {
  if (to <= start || from >= end) return null;
  return [Math.max(from, start), Math.min(to, end)];
};

/*
 * The outline with every `POINT_STRIDE`th point from the timing line, in whole viewBox units. The
 * last kept point is still at most a step before the first, as `pointAt` expects.
 */
const thinned = (track: TrackShape): TrackShape => ({
  ...track,
  step: track.step * POINT_STRIDE,
  points: track.points
    .filter((_, index) => Math.floor(index / 2) % POINT_STRIDE === 0)
    .map(value => Math.round(value))
});

/*
 * The race's opening lap as a timeline of its own, for the landing page's preview: from 3 s before
 * lights out to 2 s after the leader starts lap 2 (at most 150 s after lights out), in whole
 * seconds. Every time moves to the new `t0`; `chequered` stays after the end, so the tower never
 * switches to the classification. Gaps, stints, sectors, lap times, weather, photos and events are left out (the
 * preview shows none of them), the outline is thinned (`thinned`), and the classification keeps
 * only the cars whose series ends inside the window, whose status the tower reads.
 */
export const openingLapExcerpt = (timeline: ReplayTimeline): ReplayTimeline => {
  const from = Math.max(timeline.lightsOut - LEAD_IN, 0);
  const lapTwoStarts = Object.values(timeline.laps)
    .map(starts => starts[1])
    .filter(start => start !== undefined);
  const lapTwo = lapTwoStarts.length > 0 ? Math.ceil(Math.min(...lapTwoStarts) / 10) : Infinity;
  const to = Math.min(
    lapTwo + LAP_TWO_TAIL,
    timeline.lightsOut + MAX_AFTER_LIGHTS_OUT,
    timeline.duration
  );
  const duration = to - from;
  // The window in the payload's tenths
  const start = from * 10;
  const end = to * 10;
  const shift = (time: number) => time - start;
  // A car that retires inside the window keeps its shorter series
  const progress = Object.fromEntries(
    Object.entries(timeline.progress).map(([driver, deltas]) => [
      driver,
      Array.from(deltaDecode(deltas).subarray(from, to + 1))
    ])
  );
  const endsInside = (driver: number) => (progress[driver]?.length ?? 0) <= duration;

  return {
    ...timeline,
    t0: new Date(Date.parse(timeline.t0) + from * 1000).toISOString(),
    duration,
    lightsOut: timeline.lightsOut - from,
    track: thinned(timeline.track),
    progress: Object.fromEntries(
      Object.entries(progress).map(([driver, series]) => [driver, deltaEncode(series)])
    ),
    drivers: timeline.drivers.map(driver => ({ ...driver, photo: null })),
    laps: Object.fromEntries(
      Object.entries(timeline.laps).map(([driver, starts]) => [
        driver,
        starts
          .slice(0, 2)
          .filter(time => time >= start && time <= end)
          .map(shift)
      ])
    ),
    // The grid (time 0), then the changes inside the window
    positions: timeline.positions.flatMap(([time, driver, position]): Timed<'positions'>[] => {
      if (time === 0) return [[0, driver, position]];
      return time >= start && time <= end ? [[shift(time), driver, position]] : [];
    }),
    sectors: {},
    lapTimes: {},
    weather: [],
    raceControl: [],
    radio: [],
    overtakes: [],
    gaps: { step: 40, values: {}, intervals: {} },
    stints: [],
    // [driver, pit exit, tenths in the lane, tenths stopped]: the time in the lane, clipped to the window
    pits: timeline.pits.flatMap(([driver, exit, lane, stopped]): Timed<'pits'>[] => {
      const span = clip([exit - lane, exit], { start, end });
      return span ? [[driver, shift(span[1]), span[1] - span[0], stopped]] : [];
    }),
    trackStatus: timeline.trackStatus.flatMap(
      ([periodFrom, periodTo, kind]): Timed<'trackStatus'>[] => {
        const span = clip([periodFrom, periodTo], { start, end });
        return span ? [[shift(span[0]), shift(span[1]), kind]] : [];
      }
    ),
    chequered: Math.max(shift(timeline.chequered), duration * 10 + 10),
    classification: timeline.classification.filter(result => endsInside(result.driver))
  };
};
