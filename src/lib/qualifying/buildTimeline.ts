import {
  lapStarts,
  lapTiming,
  replayDrivers,
  replayStints,
  weatherReadings
} from '~/lib/replay/build';
import { deltaEncode, toTenths } from '~/lib/replay/encode';
import { raceControlEvents, radioEvents } from '~/lib/replay/events';
import { Driver, Lap, RaceControlMessage, Stint, TeamRadio, Weather } from '~/lib/replay/inputs';
import { isTrackFlag } from '~/lib/replay/trackStatus';
import { PositionQuality, REPLAY_VERSION, ReplayTimeline } from '~/lib/replay/types';
import { QualifyingRow } from '~/lib/season';
import { TrackShape } from '~/lib/track';
import { bestTimes } from './bestTimes';
import { lapDeletions, withOwnLapNumber } from './deletions';
import { ClockState, garageTimes } from './garage';
import { RawPart } from './parts';
import { replayTime } from './replayTime';
import { QualifyingWindow } from './window';

export interface QualifyingInputs {
  sessionKey: number;
  sprint: boolean;
  parts: RawPart[];
  window: QualifyingWindow;
  track: TrackShape;
  drivers: Driver[];
  laps: Lap[];
  stints: Stint[];
  raceControl: RaceControlMessage[];
  weather: Weather[];
  radio: TeamRadio[];
  gmtOffset: string;
  /* The official result, in order */
  results: QualifyingRow[];
  /* Metres once a second over the whole window, breaks included */
  progress: Record<number, number[]>;
  positionQuality: PositionQuality;
}

const lastPart = ({ exit, times }: QualifyingRow): 0 | 1 | 2 => {
  if (exit === null || times[2] !== null) return 2;
  return exit === 'Q2' || times[1] !== null ? 1 : 0;
};

const toMs = (seconds: number | null) => (seconds === null ? null : Math.round(seconds * 1000));

/*
 * A car's distance with the breaks cut out. It is somewhere else after a break, so whole laps are
 * added or taken off to make that the shortest way round.
 */
const withoutBreaks = (
  series: number[],
  { window, length }: { window: QualifyingWindow; length: number }
) => {
  const kept: number[] = [];
  for (const { from, to } of window.stretches) {
    const first = (from - window.t0) / 1000;
    const stretch = series.slice(first, (to - window.t0) / 1000);
    const before = kept.at(-1);
    const shift =
      before === undefined || stretch.length === 0
        ? 0
        : Math.round((before - stretch[0]) / length) * length;
    kept.push(...stretch.map(distance => distance + shift));
  }
  return kept;
};

/*
 * A qualifying session as a replay timeline, with the breaks between its parts cut out. The
 * player's times all run on the cut clock (`replayTime`); what happened in a break isn't shown.
 */
export const buildQualifyingTimeline = ({
  sessionKey,
  sprint,
  parts,
  window,
  track,
  drivers,
  laps,
  stints,
  raceControl,
  weather,
  radio,
  gmtOffset,
  results,
  progress,
  positionQuality
}: QualifyingInputs): ReplayTimeline => {
  const { t0, stretches, settled } = window;
  const cut = replayTime(stretches);
  const tenths = (time: number) => toTenths(cut.at(time), t0);
  const secondOf = (second: number) => t0 + second * 1000;
  const cutWindow = { t0, lightsOut: cut.at(parts[0].start), end: cut.end };
  const moved = <T extends { time: number }>(rows: T[]) =>
    rows.filter(({ time }) => cut.has(time)).map(row => ({ ...row, time: cut.at(row.time) }));

  const listed = new Set(drivers.map(({ driverNumber }) => driverNumber));
  // A driver OpenF1 has only a result for is still in the tower, as on the result page
  const unlisted = results
    .filter(({ driverNumber }) => !listed.has(driverNumber))
    .map(({ driverNumber, code, name, surname, team, teamColour }) => ({
      driverNumber,
      code,
      fullName: name,
      lastName: surname,
      teamName: team || null,
      teamColour,
      photo: null
    }));
  const replayDriverList = replayDrivers([...drivers, ...unlisted]);
  const numbers = replayDriverList.map(({ number }) => number);
  const lapsByDriver = Map.groupBy(laps, lap => lap.driverNumber);
  const perDriver = <T>(value: (driver: number) => T) =>
    Object.fromEntries(numbers.map(driver => [driver, value(driver)]));

  const starts = new Map(
    numbers.map(driver => {
      const own = lapsByDriver.get(driver) ?? [];
      const totalLaps = Math.max(0, ...own.map(lap => lap.lapNumber));
      return [driver, lapStarts(own, { lightsOut: parts[0].start, totalLaps })];
    })
  );
  // A lap from the garage has the wait there in its first sector and its time
  const timing = new Map(
    numbers.map(driver => [
      driver,
      lapTiming(
        (lapsByDriver.get(driver) ?? []).map(lap =>
          lap.isPitOutLap ? { ...lap, duration: null, sectors: [null, null, null] } : lap
        ),
        starts.get(driver)!
      )
    ])
  );

  const official = new Map(results.map(row => [row.driverNumber, row.times.map(toMs)]));
  const deletions = lapDeletions(raceControl, {
    laps,
    official: driver => (official.get(driver) ?? []).filter(time => time !== null)
  });
  // OpenF1 leaves out some times of a driver disqualified later: with one in the next part, their
  // own laps say what it was
  const isLeftOut = (driver: number, part: number) => {
    const times = official.get(driver) ?? [];
    return times[part] === null && times.slice(part + 1).some(time => time !== null);
  };
  const times = parts.map((part, index) =>
    bestTimes(laps, {
      start: part.start,
      settled: settled[index],
      deletions,
      official: driver => (isLeftOut(driver, index) ? 0 : (official.get(driver)?.[index] ?? null))
    })
  );
  const bestIn = (driver: number, part: number) =>
    isLeftOut(driver, part)
      ? (times[part]?.findLast(change => change.driver === driver)?.best ?? null)
      : (official.get(driver)?.[part] ?? null);
  const clockAt = (time: number): ClockState => {
    const part = parts.find(({ start, flag }) => time >= start && time <= flag);
    if (!part) return 'off';
    return part.runs.some(({ from, to }) => time >= from && time <= to) ? 'runs' : 'stopped';
  };
  const garages = garageTimes(progress, {
    length: track.length,
    clockAt: second => clockAt(secondOf(second))
  });
  // A car whose positions freeze looks stopped, but goes on setting laps
  const drivesOn = (driver: number, from: number) =>
    (lapsByDriver.get(driver) ?? []).some(
      ({ startTime, duration }) => startTime !== null && startTime > from && duration !== null
    );
  const reds = raceControl.filter(
    message => isTrackFlag(message, ['RED']) && cut.has(message.time)
  );

  return {
    version: REPLAY_VERSION,
    sessionKey,
    t0: new Date(t0).toISOString(),
    duration: Math.round((cut.end - t0) / 1000),
    lightsOut: Math.round((cutWindow.lightsOut - t0) / 1000),
    totalLaps: Math.max(...[...starts.values()].map(own => own.length)),
    positionQuality,
    track,
    drivers: replayDriverList,
    progress: perDriver(driver =>
      deltaEncode(withoutBreaks(progress[driver] ?? [], { window, length: track.length }))
    ),
    laps: perDriver(driver => starts.get(driver)!.map(tenths)),
    sectors: perDriver(driver => timing.get(driver)!.sectors),
    lapTimes: perDriver(driver => timing.get(driver)!.lapTimes),
    weather: weatherReadings(
      weather.map(reading => ({
        ...reading,
        time: reading.time < t0 ? reading.time : cut.at(reading.time)
      })),
      cutWindow
    ),
    positions: [],
    gaps: { step: 40, values: {}, intervals: {} },
    stints: replayStints(stints, Math.max(...laps.map(lap => lap.lapNumber))),
    pits: garages.flatMap(({ driver, garage }) =>
      garage.flatMap(({ from, to }): ReplayTimeline['pits'] => {
        const [start, end] = [tenths(secondOf(from)), tenths(secondOf(to))];
        return end > start ? [[driver, end, end - start, null]] : [];
      })
    ),
    trackStatus: reds.map(({ time }): ReplayTimeline['trackStatus'][number] => {
      const resumed = parts.flatMap(({ runs }) => runs).find(({ from }) => from > time);
      const stretch = stretches.find(({ to }) => time <= to)!;
      return [tenths(time), tenths(Math.min(resumed?.from ?? Infinity, stretch.to)), 'red'];
    }),
    chequered: tenths(parts.at(-1)!.flag),
    raceControl: raceControlEvents(moved(raceControl.map(withOwnLapNumber)), cutWindow),
    // The recording's time is in its file name, so these are moved once they have it
    radio: radioEvents(radio, { window: { ...cutWindow, end: stretches.at(-1)!.to }, gmtOffset })
      .filter(([time]) => cut.has(t0 + time * 100))
      .map(([time, driver, url]) => [tenths(t0 + time * 100), driver, url]),
    overtakes: [],
    classification: results.map(({ driverNumber, position }) => ({
      driver: driverNumber,
      position,
      status: 'finished'
    })),
    qualifying: {
      sprint,
      parts: parts.map((part, index) => ({
        start: tenths(part.start),
        flag: tenths(part.flag),
        settled: tenths(settled[index]),
        end: tenths(stretches[index].to),
        length: Math.round(part.length / 100),
        stops: part.runs
          .slice(0, part.chequered ? -1 : undefined)
          .map(({ to }, run) => [tenths(to), tenths(part.runs[run + 1]?.from ?? part.flag)]),
        chequered: part.chequered
      })),
      times: times
        .flat()
        .map(({ time, driver, best }): [number, number, number | null] => [
          tenths(time),
          driver,
          best
        ]),
      outLaps: laps
        .filter(lap => lap.isPitOutLap || lap.lapNumber === 1)
        .map(({ driverNumber, lapNumber }) => [driverNumber, lapNumber]),
      deleted: deletions
        .filter(({ time }) => time >= t0)
        .map(({ time, driver, lap, until }) => [
          tenths(time),
          driver,
          lap,
          until === null ? null : tenths(until)
        ]),
      // Once a driver is knocked out, their car can be parked anywhere
      stopped: garages.flatMap(({ driver, stopped }): [number, number][] => {
        const row = results.find(({ driverNumber }) => driverNumber === driver);
        // A crash can leave a driver out of the result: then they got no further than Q1
        const last = parts[row ? lastPart(row) : 0];
        if (stopped === null) return [];
        const time = secondOf(stopped);
        return time > last.flag || drivesOn(driver, time) ? [] : [[tenths(time), driver]];
      }),
      results: results.map(row => {
        const [q1, q2, q3] = [0, 1, 2].map(part => bestIn(row.driverNumber, part));
        return [row.driverNumber, q1, q2, q3, lastPart(row)];
      })
    }
  };
};
