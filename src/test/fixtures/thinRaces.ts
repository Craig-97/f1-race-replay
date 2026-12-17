/*
 * Variants of the synthetic race (`replayRace`) whose data is too thin to build a replay from,
 * however often it's retried: each replaces some rows and names the problem it should report.
 */
import { Lap, PositionChange } from '~/lib/openf1/schemas';
import { laps } from './replayRace';

interface ThinRace {
  name: string;
  rows: { laps?: Lap[]; position?: PositionChange[] };
  /* Matches the whole problem */
  problem: RegExp;
}

export const THIN_RACES: ThinRace[] = [
  {
    // No lap has a start time and no position changed after the session started
    name: 'no lap or position data to find lights out',
    rows: { laps: laps.map(lap => ({ ...lap, startTime: null })), position: [] },
    problem: /^no lap or position data to find lights out$/
  },
  {
    name: 'no timed laps',
    rows: { laps: laps.map(lap => ({ ...lap, duration: null })) },
    problem: /^no timed laps$/
  },
  {
    // 5 s laps: fresh enough data, but under 20 samples for the outline
    name: 'too few location samples for an outline',
    rows: { laps: laps.map(lap => ({ ...lap, duration: lap.duration === null ? null : 5 })) },
    problem: /^too few location samples for an outline \(\d+\)$/
  }
];
