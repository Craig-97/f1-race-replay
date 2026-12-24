/*
 * The synthetic replay race (`replayRace.ts`: three cars, three laps) as raw OpenF1 rows, for
 * tests that go through the real client (Zod and all) with only `fetch` replaced. Rows are
 * written for any race: its session and meeting keys, and every time shifted so lights out is the
 * race's start. The standings add a fourth driver who didn't race, as most real races have one
 * (a reserve or a sprint-only entrant), so the absent-driver lookup runs too.
 */
import { Endpoint, Lap } from '~/lib/openf1/schemas';
import { Race } from '~/lib/season';
import {
  drivers,
  intervals,
  laps,
  LIGHTS_OUT,
  location,
  overtakes,
  pits,
  positions,
  raceControl,
  radio,
  results,
  stints,
  weather
} from './replayRace';

type Row = Record<string, unknown>;

/* The race the rows are for, and the race before it in the season (for the standings) */
interface Options {
  race: Pick<Race, 'sessionKey' | 'meetingKey' | 'startsAt'>;
  previous?: Pick<Race, 'sessionKey' | 'meetingKey'>;
}

/* In the standings, but not in the race */
export const ABSENT_DRIVER = 99;

const COMPOUND_NAMES = {
  soft: 'SOFT',
  medium: 'MEDIUM',
  hard: 'HARD',
  intermediate: 'INTERMEDIATE',
  wet: 'WET',
  unknown: null
} as const;

/* OpenF1's lapped gap, "+1 LAP" / "+2 LAPS" */
const rawGap = (gap: number | { laps: number } | null) => {
  if (gap === null || typeof gap === 'number') return gap;
  return `+${gap.laps} ${gap.laps === 1 ? 'LAP' : 'LAPS'}`;
};

const driverRow = (
  driver: (typeof drivers)[number],
  { sessionKey, meetingKey }: { sessionKey: number; meetingKey: number }
): Row => ({
  meeting_key: meetingKey,
  session_key: sessionKey,
  driver_number: driver.driverNumber,
  name_acronym: driver.code,
  full_name: driver.fullName,
  last_name: driver.lastName,
  // Sent by OpenF1, not parsed
  broadcast_name: driver.code,
  team_name: driver.teamName,
  team_colour: driver.teamColour?.slice(1) ?? null,
  headshot_url: driver.photo?.replace('6col', '1col') ?? null
});

const lapRow = (lap: Lap, iso: (time: number) => string): Row => ({
  driver_number: lap.driverNumber,
  lap_number: lap.lapNumber,
  date_start: lap.startTime === null ? null : iso(lap.startTime),
  lap_duration: lap.duration,
  duration_sector_1: lap.sectors[0],
  duration_sector_2: lap.sectors[1],
  duration_sector_3: lap.sectors[2],
  // Sent by OpenF1, not parsed
  i1_speed: null,
  i2_speed: null,
  st_speed: null,
  is_pit_out_lap: lap.isPitOutLap
});

/* Each endpoint's rows for the race. Location holds every car: filter by driver to batch it. */
export const openF1RaceRows = ({ race, previous }: Options) => {
  const { sessionKey, meetingKey } = race;
  const shift = Date.parse(race.startsAt) - LIGHTS_OUT;
  const iso = (time: number) => new Date(time + shift).toISOString();
  const keys = { sessionKey, meetingKey };
  const absent = { ...drivers[0], driverNumber: ABSENT_DRIVER, code: 'ZZZ' };

  // Points before and after the race for everyone in it (and the absent driver), and for both
  // teams; the race before it has the same order
  const standings = (
    meetings: { sessionKey: number; meetingKey: number }[],
    entries: { field: string; value: number | string }[]
  ) =>
    meetings.flatMap(({ sessionKey: session, meetingKey: meeting }) =>
      entries.map(({ field, value }, index) => ({
        meeting_key: meeting,
        session_key: session,
        [field]: value,
        position_start: index + 1,
        position_current: index + 1,
        points_start: 100 - index * 10,
        points_current: 125 - index * 10
      }))
    );
  const meetings = previous ? [previous, keys] : [keys];

  const rows: Record<Endpoint, Row[]> = {
    sessions: [],
    meetings: [],
    drivers: drivers.map(driver => driverRow(driver, keys)),
    laps: laps.map(lap => lapRow(lap, iso)),
    location: location.map(sample => ({
      date: iso(sample.time),
      driver_number: sample.driverNumber,
      x: sample.x,
      y: sample.y,
      // Sent by OpenF1, not parsed
      z: 0
    })),
    position: positions.map(change => ({
      date: iso(change.time),
      driver_number: change.driverNumber,
      position: change.position
    })),
    intervals: intervals.map(interval => ({
      date: iso(interval.time),
      driver_number: interval.driverNumber,
      gap_to_leader: rawGap(interval.gapToLeader),
      interval: rawGap(interval.interval)
    })),
    stints: stints.map(stint => ({
      driver_number: stint.driverNumber,
      stint_number: stint.stintNumber,
      lap_start: stint.lapStart,
      lap_end: stint.lapEnd,
      compound: COMPOUND_NAMES[stint.compound],
      tyre_age_at_start: stint.tyreAgeAtStart
    })),
    pit: pits.map(pit => ({
      date: iso(pit.time),
      driver_number: pit.driverNumber,
      lap_number: pit.lapNumber,
      lane_duration: pit.laneDuration,
      stop_duration: pit.stopDuration
    })),
    race_control: raceControl.map(message => ({
      date: iso(message.time),
      category: message.category,
      flag: message.flag,
      scope: message.scope,
      message: message.message,
      lap_number: message.lapNumber,
      driver_number: message.driverNumber
    })),
    session_result: results.map(result => ({
      session_key: sessionKey,
      position: result.position,
      driver_number: result.driverNumber,
      number_of_laps: result.laps,
      points: result.points,
      dnf: result.dnf,
      dns: result.dns,
      dsq: result.dsq,
      duration: result.duration,
      gap_to_leader: rawGap(result.gapToLeader)
    })),
    weather: weather.map(reading => ({
      date: iso(reading.time),
      air_temperature: reading.airTemperature,
      track_temperature: reading.trackTemperature,
      humidity: reading.humidity,
      wind_speed: reading.windSpeed,
      wind_direction: reading.windDirection,
      rainfall: reading.raining ? 1 : 0
    })),
    // By the qualifying session, which `openF1Stub` maps to its race
    starting_grid: results.map((result, index) => ({
      session_key: sessionKey,
      driver_number: result.driverNumber,
      position: index + 1
    })),
    team_radio: radio.map(clip => ({
      date: iso(clip.time),
      driver_number: clip.driverNumber,
      recording_url: clip.url
    })),
    overtakes: overtakes.map(pass => ({
      date: iso(pass.time),
      overtaking_driver_number: pass.driverNumber,
      overtaken_driver_number: pass.overtakenNumber,
      position: pass.position
    })),
    car_data: [],
    championship_drivers: standings(meetings, [
      ...results.map(result => ({ field: 'driver_number', value: result.driverNumber })),
      { field: 'driver_number', value: ABSENT_DRIVER }
    ]),
    championship_teams: standings(
      meetings,
      [...new Set(drivers.map(driver => driver.teamName))].map(team => ({
        field: 'team_name',
        value: team!
      }))
    )
  };
  // Asked for by driver number across the season's meetings, not by session
  const absentEntry = driverRow(absent, keys);
  return { rows, absentEntry };
};
