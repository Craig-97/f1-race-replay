import { getFinishedSeason } from '~/lib/data/finishedSeasons';
import { Race } from '~/lib/season';
import { ABSENT_DRIVER, openF1RaceRows } from './fixtures/openf1Race';

const NO_RESULTS = () =>
  new Response(JSON.stringify({ detail: 'No results found.' }), { status: 404 });

/* A race in the committed seasons, and the one before it */
export const committedRace = (year: number, slug: string) => {
  const season = getFinishedSeason(year) ?? [];
  const race = season.find(candidate => candidate.slug === slug);
  if (!race?.round) throw new Error(`No committed race ${year} ${slug}`);
  const previous = season.find(candidate => candidate.round === race.round! - 1);
  return { race, previous };
};

/* The race of a race session, or of the qualifying session that set its grid */
const raceBySession = (sessionKey: number): Race | undefined => {
  for (let year = 2023; year <= 2030; year++) {
    const race = getFinishedSeason(year)?.find(candidate =>
      [candidate.sessionKey, candidate.qualifyingKey].includes(sessionKey)
    );
    if (race) return race;
  }
  return undefined;
};

const raceByMeeting = (meetingKey: number): Race | undefined => {
  for (let year = 2023; year <= 2030; year++) {
    const race = getFinishedSeason(year)?.find(candidate => candidate.meetingKey === meetingKey);
    if (race) return race;
  }
  return undefined;
};

const rowsFor = (race: Race) =>
  openF1RaceRows({ race, previous: committedRace(race.year, race.slug!).previous });

/* A race as OpenF1 sent it, trimmed (`scripts/data/redFlagFixture.mts`) */
export interface RecordedRace {
  sessionKey: number;
  /* ISO */
  lightsOut: string;
  rows: Partial<Record<string, Row[]>>;
  /* By car: `[ms after lights out, x, y]` */
  location: Record<string, number[][]>;
}

type Row = Record<string, unknown>;

/*
 * A `fetch` that answers OpenF1 for one recorded race: its rows by session, filtered by driver
 * number when asked (location too, rebuilt as OpenF1's rows). Anything else is "No results
 * found." `urls` lists every request sent, as `endpoint?query`.
 */
export const stubRecordedRace = (race: RecordedRace) => {
  const urls: string[] = [];
  const lightsOut = Date.parse(race.lightsOut);
  const location = Object.entries(race.location).flatMap(([driver, samples]) =>
    samples.map(([time, x, y]) => ({
      date: new Date(lightsOut + time).toISOString(),
      driver_number: Number(driver),
      x,
      y
    }))
  );
  const fetch = async (input: RequestInfo | URL) => {
    const url = String(input instanceof Request ? input.url : input);
    const { pathname, search, searchParams } = new URL(url);
    if (!pathname.startsWith('/v1/')) throw new Error(`Not OpenF1: ${url}`);
    const endpoint = pathname.slice('/v1/'.length);
    urls.push(`${endpoint}${search}`);
    if (Number(searchParams.get('session_key')) !== race.sessionKey) return NO_RESULTS();
    const rows = endpoint === 'location' ? location : race.rows[endpoint];
    if (!rows) return NO_RESULTS();
    const drivers = searchParams.getAll('driver_number').map(Number);
    if (drivers.length === 0) return Response.json(rows);
    return Response.json(rows.filter(row => drivers.includes(row.driver_number as number)));
  };
  return { fetch, urls };
};

/*
 * A `fetch` that answers OpenF1 the way it would for any committed race, with the synthetic
 * replay race's rows (`openf1Race.ts`): by session for race data, by meeting for standings, by
 * driver number for the absent driver's entry. Anything else is OpenF1's "No results found."
 * `urls` lists every request sent, as `endpoint?query`.
 */
export const stubOpenF1 = () => {
  const urls: string[] = [];
  const fetch = async (input: RequestInfo | URL) => {
    const url = String(input instanceof Request ? input.url : input);
    const { pathname, search, searchParams } = new URL(url);
    if (!pathname.startsWith('/v1/')) throw new Error(`Not OpenF1: ${url}`);
    const endpoint = pathname.slice('/v1/'.length);
    urls.push(`${endpoint}${search}`);
    const numbers = (name: string) => searchParams.getAll(name).map(Number);

    const meetings = numbers('meeting_key');
    if (endpoint.startsWith('championship_')) {
      const race = raceByMeeting(meetings.at(-1)!);
      if (!race) return NO_RESULTS();
      const rows = rowsFor(race).rows[endpoint as 'championship_drivers'];
      return Response.json(rows.filter(row => meetings.includes(row.meeting_key as number)));
    }

    const [sessionKey] = numbers('session_key');
    if (endpoint === 'drivers' && sessionKey === undefined) {
      // `meeting_key<=n` arrives as the key "meeting_key<" (see `buildQuery`)
      const race = raceByMeeting(numbers('meeting_key<')[0]);
      const asked = numbers('driver_number');
      return race && asked.includes(ABSENT_DRIVER)
        ? Response.json([rowsFor(race).absentEntry])
        : NO_RESULTS();
    }

    const race = sessionKey === undefined ? undefined : raceBySession(sessionKey);
    if (!race) return NO_RESULTS();
    const rows = rowsFor(race).rows[endpoint as 'laps'] ?? [];
    const drivers = numbers('driver_number');
    if (drivers.length === 0) return Response.json(rows);
    return Response.json(rows.filter(row => drivers.includes(row.driver_number as number)));
  };
  return { fetch, urls };
};
