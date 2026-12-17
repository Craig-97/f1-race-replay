import { driverName, driverSurname, FALLBACK_TEAM_COLOUR } from '~/lib/season';
import { TrackShape } from '~/lib/track';
import { deltaEncode, deltaEncodeGaps, toTenths } from './encode';
import {
  Driver,
  Interval,
  Lap,
  PitStop,
  PositionChange,
  RaceControlMessage,
  SessionResult,
  Stint,
  Weather
} from './inputs';
import { removePositionGlitches } from './positionGlitches';
import { trackStatusPeriods } from './trackStatus';
import {
  FinishStatus,
  PositionQuality,
  REPLAY_VERSION,
  ReplayDriver,
  ReplayTimeline
} from './types';
import { ReplayWindow } from './window';

const GAP_STEP_MS = 4000;

export interface ReplayInputs {
  sessionKey: number;
  window: ReplayWindow;
  track: TrackShape;
  drivers: Driver[];
  laps: Lap[];
  positions: PositionChange[];
  intervals: Interval[];
  stints: Stint[];
  pits: PitStop[];
  raceControl: RaceControlMessage[];
  results: SessionResult[];
  weather: Weather[];
  /* Metres once a second from t0 per car (from `driverProgress`), ending when it retires */
  progress: Record<number, number[]>;
  /* From `positionQuality` */
  positionQuality: PositionQuality;
  /* Cars whose location is stale or missing: the position check leaves them out */
  staleLocation?: number[];
}

const groupByDriver = <T extends { driverNumber: number }>(rows: T[]) =>
  Map.groupBy(rows, row => row.driverNumber);

/*
 * One entry per car (OpenF1 can list a driver twice). Teammates share a colour, so the team's
 * higher car number gets a ring marker.
 */
const replayDrivers = (drivers: Driver[]): ReplayDriver[] => {
  const sorted = [
    ...new Map(drivers.map(driver => [driver.driverNumber, driver])).values()
  ].toSorted((a, b) => a.driverNumber - b.driverNumber);
  const teamsSeen = new Set<string>();
  return sorted.map(driver => {
    const team = driver.teamName ?? driver.code;
    const marker = teamsSeen.has(team) ? 'ring' : 'solid';
    teamsSeen.add(team);
    return {
      number: driver.driverNumber,
      code: driver.code,
      name: driverName(driver.fullName),
      surname: driverSurname(driver),
      team: driver.teamName ?? '',
      colour: driver.teamColour ?? FALLBACK_TEAM_COLOUR,
      marker
    };
  });
};

/*
 * Each lap's start (epoch ms), lap 1 first, up to the last lap the car reached that has a start
 * (at most the race's last lap: OpenF1 also lists the slow lap after the flag). A missing start is
 * the previous start plus its time; a lap that can't be worked out either way is spaced evenly
 * between the known starts either side, so one missing lap doesn't hide the later ones.
 */
const lapStarts = (
  laps: Lap[],
  { lightsOut, totalLaps }: { lightsOut: number; totalLaps: number }
) => {
  const byNumber = new Map(laps.map(lap => [lap.lapNumber, lap]));
  const known: (number | undefined)[] = [];
  for (let number = 1; number <= totalLaps; number++) {
    const previous = byNumber.get(number - 1);
    const previousStart = known[number - 2];
    const previousEnd =
      previous?.duration != null && previousStart !== undefined
        ? previousStart + previous.duration * 1000
        : undefined;
    known.push(
      byNumber.get(number)?.startTime ?? (number === 1 ? lightsOut : undefined) ?? previousEnd
    );
  }
  // Up to the last lap with a start that the car reached (OpenF1 lists it or a later lap, such as
  // the slow lap after the flag): nothing is invented after a car retires
  const lastListed = Math.max(0, ...byNumber.keys());
  const count =
    known.findLastIndex((start, index) => start !== undefined && index < lastListed) + 1;
  const starts: number[] = [];
  for (let index = 0; index < count; index++) {
    if (known[index] !== undefined) {
      starts.push(known[index]!);
      continue;
    }
    const next = known.findIndex((start, i) => i > index && start !== undefined);
    const gap = next - index + 1;
    const before = starts[index - 1];
    starts.push(before + (known[next]! - before) / gap);
  }
  return starts;
};

/* Seconds → whole milliseconds, keeping null */
const toMs = (seconds: number | null) => (seconds === null ? null : Math.round(seconds * 1000));

/* The sum of a lap's three sectors in whole milliseconds, or null when one is missing */
const sectorSum = (sectors: (number | null)[]) =>
  sectors.reduce<number | null>(
    (total, sector) => (total === null || sector === null ? null : total + sector),
    0
  );

/*
 * Each lap's sectors (flat, whole ms) and the lap times the browser can't work out from them,
 * for the laps `lapStarts` found. A lap OpenF1 doesn't list has blank times, except a finisher's
 * last lap: it ends where the listed slow lap after the flag starts, or it would never end.
 */
const lapTiming = (laps: Lap[], starts: number[]) => {
  const byNumber = new Map(laps.map(lap => [lap.lapNumber, lap]));
  const sectors: (number | null)[] = [];
  const lapTimes: [number, number | null][] = [];
  for (let number = 1; number <= starts.length; number++) {
    const lap = byNumber.get(number);
    const own = lap ? lap.sectors.map(toMs) : [null, null, null];
    const nextStart = number === starts.length ? byNumber.get(number + 1)?.startTime : null;
    const untilNext = nextStart != null ? Math.round(nextStart - starts[number - 1]) : null;
    const time = lap ? toMs(lap.duration) : untilNext;
    sectors.push(...own);
    if (time !== sectorSum(own)) lapTimes.push([number, time]);
  }
  return { sectors, lapTimes };
};

/*
 * Readings from the last one at or before t0 (moved to time 0) to the end of the window, in the
 * payload's whole-number units
 */
const weatherReadings = (readings: Weather[], { t0, end }: ReplayWindow) => {
  const sorted = readings.toSorted((a, b) => a.time - b.time);
  const first = Math.max(
    sorted.findLastIndex(reading => reading.time <= t0),
    0
  );
  return sorted
    .slice(first)
    .filter(reading => reading.time <= end)
    .map((reading): ReplayTimeline['weather'][number] => [
      Math.max(toTenths(reading.time, t0), 0),
      Math.round(reading.airTemperature * 10),
      Math.round(reading.trackTemperature * 10),
      Math.round(reading.humidity),
      Math.round(reading.windSpeed * 10),
      Math.round(reading.windDirection) % 360,
      reading.raining ? 1 : 0
    ]);
};

/* When a lap ended (epoch ms), if OpenF1 timed it */
const lapEnd = (lap: Lap | undefined) =>
  lap?.startTime != null && lap.duration != null ? lap.startTime + lap.duration * 1000 : undefined;

/* The grid (each car's last position before lights out) at time 0, then every change */
const positionEvents = (changes: PositionChange[], { t0, lightsOut }: ReplayWindow) => {
  const sorted = changes.toSorted((a, b) => a.time - b.time);
  const grid = new Map<number, number>();
  sorted.filter(c => c.time < lightsOut).forEach(c => grid.set(c.driverNumber, c.position));
  return [
    ...[...grid]
      .toSorted(([, a], [, b]) => a - b)
      .map(([driver, position]): [number, number, number] => [0, driver, position]),
    ...sorted
      .filter(c => c.time >= lightsOut)
      .map((c): [number, number, number] => [toTenths(c.time, t0), c.driverNumber, c.position])
  ];
};

/* Stints with their lap range filled in where OpenF1 left it open */
const replayStints = (stints: Stint[], totalLaps: number) =>
  [...groupByDriver(stints)].flatMap(([driver, own]) => {
    const sorted = own.toSorted((a, b) => a.stintNumber - b.stintNumber);
    return sorted.map((stint, index): ReplayTimeline['stints'][number] => {
      const before = sorted[index - 1];
      const after = sorted[index + 1];
      const lapStart = stint.lapStart ?? (before?.lapEnd != null ? before.lapEnd + 1 : 1);
      const lapEnd = stint.lapEnd ?? (after?.lapStart != null ? after.lapStart - 1 : totalLaps);
      return [driver, lapStart, lapEnd, stint.compound, stint.tyreAgeAtStart];
    });
  });

/* Seconds → tenths; laps down → negative laps */
const encodeGap = (gap: Interval['gapToLeader']) => {
  if (gap === null) return null;
  return typeof gap === 'number' ? Math.round(gap * 10) : -gap.laps;
};

/*
 * Each car's gap to the leader and to the car ahead every 4 s from t0 (the last row OpenF1 gave
 * by then), delta-encoded
 */
const gapGrid = (
  intervals: Interval[],
  { window, seriesEnd }: { window: ReplayWindow; seriesEnd: number }
) => {
  const rows = intervals.toSorted((a, b) => a.time - b.time);
  const steps = Math.floor((window.end - window.t0) / GAP_STEP_MS) + 1;
  const toLeader: (number | null)[] = [];
  const toAhead: (number | null)[] = [];
  let next = 0;
  let current: Interval | undefined;
  for (let step = 0; step < steps; step++) {
    const time = window.t0 + step * GAP_STEP_MS;
    while (next < rows.length && rows[next].time <= time) current = rows[next++];
    const running = current !== undefined && time <= seriesEnd;
    toLeader.push(running ? encodeGap(current!.gapToLeader) : null);
    toAhead.push(running ? encodeGap(current!.interval) : null);
  }
  return { toLeader: deltaEncodeGaps(toLeader), toAhead: deltaEncodeGaps(toAhead) };
};

const finishStatus = (result: SessionResult): FinishStatus => {
  if (result.dsq) return 'dsq';
  if (result.dns) return 'dns';
  if (result.dnf) return 'dnf';
  return 'finished';
};

/*
 * Steps 4 and 5: the tower data and the compact timeline the browser downloads. Times become
 * tenths of a second from t0 and distances whole metres, delta-encoded.
 */
export const buildReplayTimeline = ({
  sessionKey,
  window,
  track,
  drivers,
  laps,
  positions,
  intervals,
  stints,
  pits,
  raceControl,
  results,
  weather,
  progress,
  positionQuality,
  staleLocation = []
}: ReplayInputs): ReplayTimeline => {
  const { t0 } = window;
  const lapsByDriver = groupByDriver(laps);
  const intervalsByDriver = groupByDriver(intervals);
  const winner = results.find(result => result.position === 1);
  // A result without a lap count from OpenF1 has `laps: 0`. Then count timed laps: OpenF1 also
  // lists the slow lap after the flag, untimed
  const totalLaps =
    winner?.laps ||
    Math.max(...laps.filter(lap => lap.duration !== null).map(lap => lap.lapNumber));
  const { periods, chequered } = trackStatusPeriods(raceControl, window);
  const replayDriverList = replayDrivers(drivers);
  const numbers = replayDriverList.map(driver => driver.number);
  const starts = new Map(
    numbers.map(driver => [
      driver,
      lapStarts(lapsByDriver.get(driver) ?? [], { lightsOut: window.lightsOut, totalLaps })
    ])
  );
  const timing = new Map(
    numbers.map(driver => [driver, lapTiming(lapsByDriver.get(driver) ?? [], starts.get(driver)!)])
  );
  // The last second each car has a position for
  const seriesEnd = (driver: number) => t0 + ((progress[driver]?.length ?? 0) - 1) * 1000;
  const gaps = new Map(
    numbers.map(driver => [
      driver,
      gapGrid(intervalsByDriver.get(driver) ?? [], { window, seriesEnd: seriesEnd(driver) })
    ])
  );
  // Without a chequered flag message, the race ends when the winner finishes
  const winnerFinish =
    lapEnd(
      lapsByDriver.get(winner?.driverNumber ?? -1)?.find(lap => lap.lapNumber === totalLaps)
    ) ?? window.end;
  // `pit.time` is OpenF1's `date`, the pit exit time, so the player counts back by the lane time
  const pitStops = pits
    .filter(pit => pit.laneDuration !== null && pit.time >= window.lightsOut)
    .toSorted((a, b) => a.time - b.time)
    .map((pit): ReplayTimeline['pits'][number] => [
      pit.driverNumber,
      toTenths(pit.time, t0),
      Math.round(pit.laneDuration! * 10)
    ]);
  const trackStatus = periods.map((period): ReplayTimeline['trackStatus'][number] => [
    toTenths(period.from, t0),
    toTenths(period.to, t0),
    period.kind
  ]);
  const chequeredAt = toTenths(chequered ?? winnerFinish, t0);
  // Approximate locations can't judge OpenF1's positions, so they're kept as reported
  const reported = positionEvents(positions, window);
  const ranked =
    positionQuality === 'good'
      ? removePositionGlitches(reported, {
          progress,
          pits: pitStops,
          trackStatus,
          lightsOut: toTenths(window.lightsOut, t0),
          chequered: chequeredAt,
          untrusted: staleLocation
        }).events
      : reported;

  return {
    version: REPLAY_VERSION,
    sessionKey,
    t0: new Date(t0).toISOString(),
    duration: Math.round((window.end - t0) / 1000),
    lightsOut: Math.round((window.lightsOut - t0) / 1000),
    totalLaps,
    positionQuality,
    track,
    drivers: replayDriverList,
    progress: Object.fromEntries(
      numbers.map(driver => [driver, deltaEncode(progress[driver] ?? [])])
    ),
    laps: Object.fromEntries(
      numbers.map(driver => [driver, starts.get(driver)!.map(time => toTenths(time, t0))])
    ),
    sectors: Object.fromEntries(numbers.map(driver => [driver, timing.get(driver)!.sectors])),
    lapTimes: Object.fromEntries(numbers.map(driver => [driver, timing.get(driver)!.lapTimes])),
    weather: weatherReadings(weather, window),
    positions: ranked,
    gaps: {
      step: 40,
      values: Object.fromEntries(numbers.map(driver => [driver, gaps.get(driver)!.toLeader])),
      intervals: Object.fromEntries(numbers.map(driver => [driver, gaps.get(driver)!.toAhead]))
    },
    stints: replayStints(stints, totalLaps),
    pits: pitStops,
    trackStatus,
    chequered: chequeredAt,
    classification: results
      .toSorted((a, b) => (a.position ?? Infinity) - (b.position ?? Infinity))
      .map(result => ({
        driver: result.driverNumber,
        position: result.position,
        status: finishStatus(result)
      }))
  };
};
