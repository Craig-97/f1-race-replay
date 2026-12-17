import { z } from 'zod';

/*
 * Zod schemas for the OpenF1 endpoints we use. Each one keeps only the fields we need and maps
 * them to our own camelCase types: timestamps become epoch milliseconds, team colours get a `#`,
 * lapped gaps ("+1 LAP") become `{ laps: 1 }`.
 */

// OpenF1 timestamps look like "2025-12-07T13:03:27.584000+00:00" (fraction optional)
const ISO_WITH_OFFSET = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;
const LAPS_DOWN = /^\+(\d+) LAPS?$/;
const HEX_COLOUR = /^[0-9a-f]{6}$/i;

const time = z
  .string()
  .regex(ISO_WITH_OFFSET, 'Expected an ISO timestamp with a UTC offset')
  .transform(value => Date.parse(value))
  .refine(value => Number.isFinite(value), 'Unparseable timestamp');

/* A car's distance behind: seconds, whole laps, or unknown */
export type Gap = number | { laps: number } | null;

const gap = z
  .union([z.number(), z.string().regex(LAPS_DOWN, 'Expected "+n LAP(S)"'), z.null()])
  .optional()
  .transform((value): Gap => {
    if (value === undefined || value === null) return null;
    if (typeof value === 'number') return value;
    return { laps: Number(LAPS_DOWN.exec(value)![1]) };
  });

// Booleans older sessions sometimes leave out
const flag = z
  .boolean()
  .nullish()
  .transform(value => value ?? false);

export type Compound = 'soft' | 'medium' | 'hard' | 'intermediate' | 'wet' | 'unknown';

const COMPOUNDS: Partial<Record<string, Compound>> = {
  SOFT: 'soft',
  MEDIUM: 'medium',
  HARD: 'hard',
  INTERMEDIATE: 'intermediate',
  WET: 'wet'
};

const sessionSchema = z
  .object({
    session_key: z.number().int(),
    meeting_key: z.number().int(),
    circuit_key: z.number().int(),
    circuit_short_name: z.string(),
    country_name: z.string(),
    country_code: z.string(),
    location: z.string(),
    date_start: time,
    date_end: time,
    gmt_offset: z.string(),
    is_cancelled: flag
  })
  .transform(s => ({
    sessionKey: s.session_key,
    meetingKey: s.meeting_key,
    circuitKey: s.circuit_key,
    circuitShortName: s.circuit_short_name,
    countryName: s.country_name,
    countryCode: s.country_code,
    location: s.location,
    startTime: s.date_start,
    endTime: s.date_end,
    gmtOffset: s.gmt_offset,
    isCancelled: s.is_cancelled
  }));

const meetingSchema = z
  .object({
    meeting_key: z.number().int(),
    meeting_name: z.string(),
    location: z.string(),
    country_name: z.string(),
    circuit_short_name: z.string()
  })
  .transform(m => ({
    meetingKey: m.meeting_key,
    meetingName: m.meeting_name,
    location: m.location,
    countryName: m.country_name,
    circuitShortName: m.circuit_short_name
  }));

const sessionResultSchema = z
  .object({
    session_key: z.number().int(),
    position: z.number().int().nullable(),
    driver_number: z.number().int(),
    number_of_laps: z.number().int().nullable(),
    points: z.number().nullish(),
    dnf: flag,
    dns: flag,
    dsq: flag,
    duration: z.number().nullish(),
    gap_to_leader: gap
  })
  .transform(r => ({
    sessionKey: r.session_key,
    position: r.position,
    driverNumber: r.driver_number,
    laps: r.number_of_laps ?? 0,
    points: r.points ?? 0,
    dnf: r.dnf,
    dns: r.dns,
    dsq: r.dsq,
    duration: r.duration ?? null,
    gapToLeader: r.gap_to_leader
  }));

const driverSchema = z
  .object({
    meeting_key: z.number().int(),
    session_key: z.number().int(),
    driver_number: z.number().int(),
    name_acronym: z.string(),
    full_name: z.string(),
    last_name: z.string().nullish(),
    broadcast_name: z.string(),
    team_name: z.string().nullish(),
    team_colour: z.string().nullish()
  })
  .transform(d => ({
    meetingKey: d.meeting_key,
    sessionKey: d.session_key,
    driverNumber: d.driver_number,
    code: d.name_acronym,
    fullName: d.full_name,
    // "Verstappen"; null when OpenF1 has none
    lastName: d.last_name?.trim() || null,
    broadcastName: d.broadcast_name,
    teamName: d.team_name ?? null,
    // "#RRGGBB", or null when OpenF1 has none (or sends something that isn't a hex colour)
    teamColour:
      d.team_colour && HEX_COLOUR.test(d.team_colour) ? `#${d.team_colour.toUpperCase()}` : null
  }));

/* Sector 1, 2 and 3 times in seconds; null where OpenF1 has none */
type Sectors = [number | null, number | null, number | null];

// A sector time or speed OpenF1 may leave out or send as null
const optionalNumber = z
  .number()
  .nullish()
  .transform(value => value ?? null);

const lapSchema = z
  .object({
    driver_number: z.number().int(),
    lap_number: z.number().int(),
    date_start: time.nullable(),
    lap_duration: z.number().nullable(),
    duration_sector_1: optionalNumber,
    duration_sector_2: optionalNumber,
    duration_sector_3: optionalNumber,
    i1_speed: optionalNumber,
    i2_speed: optionalNumber,
    st_speed: optionalNumber,
    is_pit_out_lap: flag
  })
  .transform(l => ({
    driverNumber: l.driver_number,
    lapNumber: l.lap_number,
    startTime: l.date_start,
    duration: l.lap_duration,
    sectors: [l.duration_sector_1, l.duration_sector_2, l.duration_sector_3] as Sectors,
    // km/h at the two intermediates and the speed trap; null where OpenF1 has none
    speeds: { i1: l.i1_speed, i2: l.i2_speed, trap: l.st_speed },
    isPitOutLap: l.is_pit_out_lap
  }));

// Decimetres in the circuit's own frame
const locationSchema = z
  .object({
    date: time,
    driver_number: z.number().int(),
    x: z.number(),
    y: z.number(),
    z: z.number()
  })
  .transform(l => ({ time: l.date, driverNumber: l.driver_number, x: l.x, y: l.y, z: l.z }));

const positionSchema = z
  .object({ date: time, driver_number: z.number().int(), position: z.number().int() })
  .transform(p => ({ time: p.date, driverNumber: p.driver_number, position: p.position }));

const intervalSchema = z
  .object({ date: time, driver_number: z.number().int(), gap_to_leader: gap, interval: gap })
  .transform(i => ({
    time: i.date,
    driverNumber: i.driver_number,
    gapToLeader: i.gap_to_leader,
    interval: i.interval
  }));

const stintSchema = z
  .object({
    driver_number: z.number().int(),
    stint_number: z.number().int(),
    lap_start: z.number().int().nullable(),
    lap_end: z.number().int().nullable(),
    compound: z.string().nullable(),
    tyre_age_at_start: z.number().int().nullish()
  })
  .transform(s => ({
    driverNumber: s.driver_number,
    stintNumber: s.stint_number,
    lapStart: s.lap_start,
    lapEnd: s.lap_end,
    compound: COMPOUNDS[s.compound ?? ''] ?? 'unknown',
    // Laps already on the tyre when the stint began; null where OpenF1 has none
    tyreAgeAtStart: s.tyre_age_at_start ?? null
  }));

const pitSchema = z
  .object({
    date: time,
    driver_number: z.number().int(),
    lap_number: z.number().int().nullable(),
    lane_duration: z.number().nullish(),
    pit_duration: z.number().nullish()
  })
  .transform(p => ({
    time: p.date,
    driverNumber: p.driver_number,
    lapNumber: p.lap_number,
    // Seconds from pit entry to pit exit; older sessions only have `pit_duration`
    laneDuration: p.lane_duration ?? p.pit_duration ?? null
  }));

const raceControlSchema = z
  .object({
    date: time,
    category: z.string(),
    flag: z.string().nullable(),
    scope: z.string().nullable(),
    message: z.string(),
    lap_number: z.number().int().nullish(),
    driver_number: z.number().int().nullish()
  })
  .transform(m => ({
    time: m.date,
    category: m.category,
    flag: m.flag,
    scope: m.scope,
    message: m.message,
    lapNumber: m.lap_number ?? null,
    driverNumber: m.driver_number ?? null
  }));

/*
 * One reading a minute from the circuit's weather station, from about an hour before the start.
 * Temperatures in °C, humidity in %, wind speed in m/s, wind direction in degrees the wind comes
 * from (clockwise from north); `rainfall` is 0 or 1. Pressure is left out.
 */
const weatherSchema = z
  .object({
    date: time,
    air_temperature: z.number(),
    track_temperature: z.number(),
    humidity: z.number(),
    wind_speed: z.number(),
    wind_direction: z.number(),
    rainfall: z.number()
  })
  .transform(w => ({
    time: w.date,
    airTemperature: w.air_temperature,
    trackTemperature: w.track_temperature,
    humidity: w.humidity,
    windSpeed: w.wind_speed,
    windDirection: w.wind_direction,
    raining: w.rainfall > 0
  }));

/*
 * Championship standings (beta): one row per driver or team for each points session (sprint and
 * race), with the standing before (`*Start`) and after (`*Current`) that session. Positions and
 * points can be missing (2023 round 1 has no `position_start`).
 */
const standingSchema = z.object({
  meeting_key: z.number().int(),
  session_key: z.number().int(),
  position_start: z.number().int().nullish(),
  position_current: z.number().int().nullish(),
  points_start: z.number().nullish(),
  points_current: z.number().nullish()
});

const standingFields = (s: z.output<typeof standingSchema>) => ({
  meetingKey: s.meeting_key,
  sessionKey: s.session_key,
  positionStart: s.position_start ?? null,
  positionCurrent: s.position_current ?? null,
  pointsStart: s.points_start ?? null,
  pointsCurrent: s.points_current ?? null
});

const driverStandingSchema = standingSchema
  .extend({ driver_number: z.number().int() })
  .transform(s => ({ ...standingFields(s), driverNumber: s.driver_number }));

const teamStandingSchema = standingSchema
  .extend({ team_name: z.string() })
  .transform(s => ({ ...standingFields(s), teamName: s.team_name }));

/* The schema each endpoint's rows are parsed with */
export const ENDPOINT_SCHEMAS = {
  sessions: sessionSchema,
  meetings: meetingSchema,
  session_result: sessionResultSchema,
  drivers: driverSchema,
  laps: lapSchema,
  location: locationSchema,
  position: positionSchema,
  intervals: intervalSchema,
  stints: stintSchema,
  pit: pitSchema,
  race_control: raceControlSchema,
  weather: weatherSchema,
  championship_drivers: driverStandingSchema,
  championship_teams: teamStandingSchema
} as const;

export type Endpoint = keyof typeof ENDPOINT_SCHEMAS;

/*
 * Endpoints whose rows are parsed one by one, a bad row skipped (with a warning) instead of
 * failing the whole response, and the share of a response's rows that may be bad. One odd sample
 * among a race's ~450,000 locations mustn't stop a replay being built, but more than 1% bad
 * means the format changed, so that still fails. Weather is optional: any number may be bad.
 * Endpoints left out are strict: one bad row fails the response.
 */
export const MAX_BAD_ROW_SHARE: Partial<Record<Endpoint, number>> = {
  location: 0.01,
  intervals: 0.01,
  position: 0.01,
  race_control: 0.01,
  pit: 0.01,
  weather: 1
};
export type EndpointRow<E extends Endpoint> = z.output<(typeof ENDPOINT_SCHEMAS)[E]>;

export type Session = EndpointRow<'sessions'>;
export type Meeting = EndpointRow<'meetings'>;
export type SessionResult = EndpointRow<'session_result'>;
export type Driver = EndpointRow<'drivers'>;
export type Lap = EndpointRow<'laps'>;
export type LocationSample = EndpointRow<'location'>;
export type PositionChange = EndpointRow<'position'>;
export type Interval = EndpointRow<'intervals'>;
export type Stint = EndpointRow<'stints'>;
export type PitStop = EndpointRow<'pit'>;
export type RaceControlMessage = EndpointRow<'race_control'>;
export type Weather = EndpointRow<'weather'>;
export type DriverStanding = EndpointRow<'championship_drivers'>;
export type TeamStanding = EndpointRow<'championship_teams'>;
