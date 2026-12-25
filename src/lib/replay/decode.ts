import { TrackShape } from '~/lib/track';
import { deltaDecode, deltaDecodeGaps } from './encode';
import { racingStops } from './feed';
import { sectorSum } from './sectors';
import { InvestigationSpan, PenaltySpan, stewardSpans } from './stewards';
import {
  FinishStatus,
  PositionQuality,
  QualifyingTimeline,
  ReplayDriver,
  ReplayTimeline,
  TrackStatusKind,
  TyreCompound
} from './types';

/* A car's position changes, oldest first: `positions[i]` from `times[i]` (seconds) */
interface PositionEvents {
  times: number[];
  positions: number[];
}

export interface StintSpan {
  firstLap: number;
  lastLap: number;
  compound: TyreCompound;
  /* Laps on the tyre when it was fitted; null if unknown */
  tyreAgeAtStart: number | null;
}

/* From and to, in seconds from t0 */
export interface Span {
  from: number;
  to: number;
}

/* A pit visit: in the lane from and to; seconds standing still, null when unknown */
export interface PitSpan extends Span {
  stopped: number | null;
}

interface TrackStatusSpan extends Span {
  kind: TrackStatusKind;
}

/* A weather reading in real units: seconds from t0, °C, %, m/s, degrees the wind blows from */
export interface WeatherReading {
  time: number;
  air: number;
  track: number;
  humidity: number;
  windSpeed: number;
  windDirection: number;
  raining: boolean;
}

type Three<T> = [T, T, T];

/* One lap of one car; times in seconds (from t0 for `start` and `sectorEnds`) */
export interface DecodedLap {
  lap: number;
  start: number;
  /* S1, S2, S3; null where OpenF1 has none */
  sectors: Three<number | null>;
  /*
   * When each sector ended: start + S1, start + S1 + S2 (null if either is missing), and the
   * lap's end (the next lap's start, else start + its time; null for a lap that never ends)
   */
  sectorEnds: Three<number | null>;
  /* The listed lap time, else the sum of the sectors; null when unknown */
  time: number | null;
  /* The car entered the pit lane during the lap */
  pitted: boolean;
  /* Race control deleted it, so it sets no best (qualifying only) */
  deleted: boolean;
  /* Each sector end's index in `sectorEvents`; null where the end isn't known */
  events: Three<number | null>;
}

/* A sector ending; sector 2 (the third) is the lap's completion */
export interface SectorEvent {
  time: number;
  driver: number;
  lap: number;
  sector: 0 | 1 | 2;
}

/*
 * The timeline as the player reads it: decoded once when it arrives, then never changed. Every
 * time is in seconds from `t0` (the payload's tenths divided by ten), grouped by car number.
 */
export interface DecodedTimeline {
  sessionKey: number;
  t0: string;
  duration: number;
  lightsOut: number;
  totalLaps: number;
  positionQuality: PositionQuality;
  track: TrackShape;
  drivers: ReplayDriver[];
  /* Metres from the timing line once a second from t0; the series stops when the car retires */
  progress: Record<number, Float32Array>;
  /* When each lap started, lap 1 first */
  laps: Record<number, number[]>;
  /* When the leader started each lap (the first car to start it), lap 1 first */
  leaderLaps: number[];
  positions: Record<number, PositionEvents>;
  /* Gap to the leader every `gapStep` seconds from t0, in tenths; negative = laps down */
  gaps: Record<number, (number | null)[]>;
  /* OpenF1's gap to the car ahead, on the same steps and in the same units as `gaps` */
  intervals: Record<number, (number | null)[]>;
  gapStep: number;
  stints: Record<number, StintSpan[]>;
  /* Time in the pit lane */
  pits: Record<number, PitSpan[]>;
  trackStatus: TrackStatusSpan[];
  chequered: number;
  /* Oldest first */
  raceControl: { time: number; message: string }[];
  radio: { time: number; driver: number; url: string }[];
  /* Passes made on track, oldest first */
  overtakes: { time: number; driver: number; overtaken: number; position: number }[];
  classification: { driver: number; position: number | null; status: FinishStatus }[];
  /* Oldest first; the first at time 0 when there is any */
  weather: WeatherReading[];
  driverLaps: Record<number, DecodedLap[]>;
  /* Every known sector end of every lap by time (ties by driver, then lap and sector) */
  sectorEvents: SectorEvent[];
  /*
   * Running bests over `sectorEvents`: `bestSector[k][i]` is the quickest sector k shown by the
   * first i + 1 events, `bestLap[i]` the quickest lap completed by then; Infinity for none.
   * `bestLapDriver[i]` set it first; null for none
   */
  bestSector: Three<number[]>;
  bestLap: number[];
  bestLapDriver: (number | null)[];
  penalties: PenaltySpan[];
  investigations: InvestigationSpan[];
  /* Only for a qualifying session; still in the payload's units (tenths and ms) */
  qualifying?: QualifyingTimeline;
}

const seconds = (tenths: number) => tenths / 10;

/* The first start of each lap by any car */
const leaderLapStarts = (laps: Record<number, number[]>) => {
  const starts: number[] = [];
  Object.values(laps).forEach(own =>
    own.forEach((start, index) => {
      starts[index] = Math.min(starts[index] ?? Infinity, start);
    })
  );
  return starts;
};

/* A sector or lap time from the payload's whole milliseconds; null (or missing) stays null */
const fromMs = (ms: number | null | undefined) => (ms == null ? null : ms / 1000);

/* Each lap's sectors, time, sector ends and pit visit (sector event indexes are filled in later) */
const decodeDriverLaps = (
  timeline: ReplayTimeline,
  { driver, starts, pits }: { driver: number; starts: number[]; pits: Span[] }
) => {
  const sectorMs = timeline.sectors[driver] ?? [];
  const listed = new Map(timeline.lapTimes[driver] ?? []);
  const deleted = timeline.qualifying?.deleted.filter(([, own]) => own === driver);
  return starts.map((start, index): DecodedLap => {
    const lap = index + 1;
    const ms = [0, 1, 2].map(sector => sectorMs[index * 3 + sector] ?? null);
    const sectors = ms.map(fromMs) as Three<number | null>;
    const time = listed.has(lap) ? fromMs(listed.get(lap)) : fromMs(sectorSum(ms));
    const [s1, s2] = sectors;
    const firstEnd = s1 === null ? null : start + s1;
    const end = starts[index + 1] ?? (time === null ? null : start + time);
    return {
      lap,
      start,
      sectors,
      sectorEnds: [firstEnd, firstEnd === null || s2 === null ? null : firstEnd + s2, end],
      time,
      pitted: pits.some(pit => pit.from >= start && pit.from < (end ?? Infinity)),
      deleted: deleted?.some(([, , gone, until]) => gone === lap && until === null) ?? false,
      events: [null, null, null]
    };
  });
};

/*
 * Every known sector end, sorted, with each lap's `events` pointed at its own; and the running
 * bests. A sector whose end isn't known shows when its lap completes, so a completion counts
 * all three sectors and the lap time.
 */
const sectorTimeline = (driverLaps: Record<number, DecodedLap[]>) => {
  const events: (SectorEvent & { owner: DecodedLap })[] = [];
  Object.entries(driverLaps).forEach(([driver, own]) =>
    own.forEach(lap =>
      lap.sectorEnds.forEach((time, sector) => {
        if (time === null) return;
        events.push({
          time,
          driver: Number(driver),
          lap: lap.lap,
          sector: sector as 0 | 1 | 2,
          owner: lap
        });
      })
    )
  );
  events.sort(
    (a, b) => a.time - b.time || a.driver - b.driver || a.lap - b.lap || a.sector - b.sector
  );
  const bestSector: Three<number[]> = [[], [], []];
  const bestLap: number[] = [];
  const bestLapDriver: (number | null)[] = [];
  const best = [Infinity, Infinity, Infinity];
  let bestTime = Infinity;
  let holder: number | null = null;
  events.forEach(({ owner, sector, driver }, index) => {
    owner.events[sector] = index;
    if (!owner.deleted) {
      const shown = sector === 2 ? [0, 1, 2] : [sector];
      shown.forEach(k => {
        best[k] = Math.min(best[k], owner.sectors[k] ?? Infinity);
      });
      if (sector === 2 && owner.time !== null && owner.time < bestTime) {
        bestTime = owner.time;
        holder = driver;
      }
    }
    best.forEach((value, k) => bestSector[k].push(value));
    bestLap.push(bestTime);
    bestLapDriver.push(holder);
  });
  return {
    sectorEvents: events.map(({ owner: _owner, ...event }): SectorEvent => event),
    bestSector,
    bestLap,
    bestLapDriver
  };
};

/* Undoes the server's compact encoding (see `buildReplayTimeline`) */
export const decodeTimeline = (timeline: ReplayTimeline): DecodedTimeline => {
  const numbers = timeline.drivers.map(driver => driver.number);
  const perDriver = <T>(value: (driver: number) => T): Record<number, T> =>
    Object.fromEntries(numbers.map(driver => [driver, value(driver)]));

  const laps = perDriver(driver => (timeline.laps[driver] ?? []).map(seconds));

  const positions = perDriver((): PositionEvents => ({ times: [], positions: [] }));
  timeline.positions.forEach(([time, driver, position]) => {
    positions[driver] ??= { times: [], positions: [] };
    positions[driver].times.push(seconds(time));
    positions[driver].positions.push(position);
  });

  const stints = perDriver((): StintSpan[] => []);
  timeline.stints.forEach(([driver, firstLap, lastLap, compound, tyreAgeAtStart]) => {
    stints[driver] ??= [];
    stints[driver].push({ firstLap, lastLap, compound, tyreAgeAtStart });
  });

  const pits = perDriver((): PitSpan[] => []);
  // `time` is the pit exit (OpenF1's `date`), so the car is in the lane for `lane` before it
  timeline.pits.forEach(([driver, time, lane, stopped]) => {
    pits[driver] ??= [];
    pits[driver].push({
      from: seconds(time - lane),
      to: seconds(time),
      stopped: stopped === null ? null : seconds(stopped)
    });
  });

  const driverLaps = perDriver(driver =>
    decodeDriverLaps(timeline, { driver, starts: laps[driver], pits: pits[driver] ?? [] })
  );
  const raceControl = timeline.raceControl.map(([time, message]) => ({
    time: seconds(time),
    message
  }));
  const chequered = seconds(timeline.chequered);
  const trackStatus = timeline.trackStatus.map(([from, to, kind]) => ({
    from: seconds(from),
    to: seconds(to),
    kind
  }));
  const stops = racingStops({ pits, trackStatus, lightsOut: timeline.lightsOut });

  return {
    sessionKey: timeline.sessionKey,
    t0: timeline.t0,
    duration: timeline.duration,
    lightsOut: timeline.lightsOut,
    totalLaps: timeline.totalLaps,
    positionQuality: timeline.positionQuality,
    track: timeline.track,
    drivers: timeline.drivers,
    progress: perDriver(driver => deltaDecode(timeline.progress[driver] ?? [])),
    laps,
    leaderLaps: leaderLapStarts(laps),
    positions,
    gaps: perDriver(driver => deltaDecodeGaps(timeline.gaps.values[driver] ?? [])),
    intervals: perDriver(driver => deltaDecodeGaps(timeline.gaps.intervals[driver] ?? [])),
    gapStep: seconds(timeline.gaps.step),
    stints,
    pits,
    trackStatus,
    chequered,
    raceControl,
    radio: timeline.radio.map(([time, driver, url]) => ({ time: seconds(time), driver, url })),
    overtakes: timeline.overtakes.map(([time, driver, overtaken, position]) => ({
      time: seconds(time),
      driver,
      overtaken,
      position
    })),
    classification: timeline.classification,
    weather: timeline.weather.map(
      ([time, air, track, humidity, windSpeed, windDirection, rain]): WeatherReading => ({
        time: seconds(time),
        air: air / 10,
        track: track / 10,
        humidity,
        windSpeed: windSpeed / 10,
        windDirection,
        raining: rain === 1
      })
    ),
    driverLaps,
    ...sectorTimeline(driverLaps),
    ...stewardSpans(raceControl, { chequered, stops }),
    qualifying: timeline.qualifying
  };
};
