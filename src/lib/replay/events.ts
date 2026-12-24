import { offsetMinutes } from '~/lib/season';
import { toTenths } from './encode';
import { Overtake, RaceControlMessage, TeamRadio } from './inputs';
import { ReplayTimeline } from './types';
import { ReplayWindow } from './window';

/* Every lapped car gets a blue flag, and each yellow sector a clear one: neither tells the story */
const isNoise = ({ category, flag, scope }: RaceControlMessage) =>
  category === 'Flag' && (flag === 'BLUE' || (flag === 'CLEAR' && scope === 'Sector'));

/* Race control's messages during the replay, oldest first, without the noise */
export const raceControlEvents = (
  messages: RaceControlMessage[],
  { t0, end }: ReplayWindow
): ReplayTimeline['raceControl'] =>
  messages
    .filter(message => message.time >= t0 && message.time <= end && !isNoise(message))
    .toSorted((a, b) => a.time - b.time)
    .map(({ time, message }) => [toTenths(time, t0), message.trim()]);

const CLIP_TIME = /_(\d{4})(\d{2})(\d{2})_(\d{2})(\d{2})(\d{2})\.mp3$/;
// F1 publishes a clip after it was recorded, and within minutes
const MAX_PUBLISH_DELAY_MS = 30 * 60 * 1000;

/*
 * When a clip was recorded (epoch ms): the circuit's local time in its file name, or when it was
 * published if the name has none that fits
 */
const recordedAt = ({ url, time }: TeamRadio, gmtOffset: string) => {
  const match = CLIP_TIME.exec(url);
  if (!match) return time;
  const [year, month, day, hour, minute, second] = match.slice(1).map(Number);
  const recorded =
    Date.UTC(year, month - 1, day, hour, minute, second) - offsetMinutes(gmtOffset) * 60_000;
  return recorded <= time && time - recorded <= MAX_PUBLISH_DELAY_MS ? recorded : time;
};

/* Team radio during the replay, oldest first */
export const radioEvents = (
  radio: TeamRadio[],
  { window: { t0, end }, gmtOffset }: { window: ReplayWindow; gmtOffset: string }
): ReplayTimeline['radio'] =>
  radio
    .map(clip => ({ ...clip, time: recordedAt(clip, gmtOffset) }))
    .filter(({ time }) => time >= t0 && time <= end)
    .toSorted((a, b) => a.time - b.time)
    .map(({ time, driverNumber, url }) => [toTenths(time, t0), driverNumber, url]);

/* Tenths. A car just out of the pits is still finding its place among the cars it rejoins */
const AFTER_PIT_EXIT = 100;
/* How long a pass must last to count, so two cars side by side don't make a string of them */
const HELD_FOR = 80;
/* A car passed this soon before it stops was slowing with a problem, not beaten */
const BEFORE_RETIRING = 600;
/* OpenF1 can list one pass twice, seconds apart */
const REPEATED_WITHIN = 300;

type Passes = ReplayTimeline['overtakes'];

/* Without a pass listed again just after it was made, unless it was undone in between */
const withoutRepeats = (passes: Passes) => {
  const kept: Passes = [];
  for (const pass of passes) {
    const [time, driver, overtaken] = pass;
    const last = kept.findLast(([, a, b]) =>
      [a, b].every(car => car === driver || car === overtaken)
    );
    const repeated = last?.[1] === driver && time - last[0] <= REPEATED_WITHIN;
    if (!repeated) kept.push(pass);
  }
  return kept;
};

interface PassOptions {
  t0: number;
  /* Tenths from here on: when the leader starts lap 2 (the first lap is one long shuffle) */
  from: number;
  chequered: number;
  /* The race order's changes, the grid first at time 0 */
  positions: ReplayTimeline['positions'];
  pits: ReplayTimeline['pits'];
  trackStatus: ReplayTimeline['trackStatus'];
  /* When each car stopped for good, for those that did */
  retiredAt: Map<number, number>;
}

/*
 * The overtakes made on track. OpenF1 lists every change of place, most of them from pit stops, so
 * a pass counts only when neither car is in or just out of the pits, the race is running (no
 * Safety Car, VSC or red flag), the passed car isn't about to retire, and it still holds 8 s later.
 */
export const onTrackPasses = (
  overtakes: Overtake[],
  { t0, from, chequered, positions, pits, trackStatus, retiredAt }: PassOptions
): Passes => {
  const changes = Map.groupBy(positions, ([, driver]) => driver);
  const placeAt = (driver: number, time: number) =>
    changes.get(driver)?.findLast(([changed]) => changed <= time)?.[2] ?? Infinity;
  const pitting = (driver: number, time: number) =>
    pits.some(
      ([car, exit, lane]) => car === driver && time >= exit - lane && time <= exit + AFTER_PIT_EXIT
    );
  const neutralised = (time: number) => trackStatus.some(([a, b]) => time >= a && time <= b);

  const passes = overtakes
    .map((pass): ReplayTimeline['overtakes'][number] => [
      toTenths(pass.time, t0),
      pass.driverNumber,
      pass.overtakenNumber,
      pass.position
    ])
    .toSorted(([a], [b]) => a - b)
    .filter(([time, driver, overtaken]) => {
      const held = time + HELD_FOR;
      return (
        time >= from &&
        time <= chequered &&
        !neutralised(time) &&
        ![driver, overtaken].some(car => pitting(car, time) || pitting(car, held)) &&
        time < (retiredAt.get(overtaken) ?? Infinity) - BEFORE_RETIRING &&
        placeAt(driver, held) < placeAt(overtaken, held)
      );
    });
  return withoutRepeats(passes);
};
