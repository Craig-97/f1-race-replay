/*
 * Writes src/test/fixtures/redFlagRace.json: São Paulo 2023 (session 9205) as OpenF1 sent it, for
 * the real-race check over a red flag (DC-04, `redFlagRace.test.ts`). The red flag came out on
 * lap 2, the cars went through the pit lane and stopped there for 25 minutes, and the race
 * restarted from the grid on lap 4.
 *
 * Trimmed to stay small: five cars (the podium, a lap-1 retirement and a car that didn't start)
 * and the race up to the leader's lap 10. Every row after the cut is dropped, and the finishers'
 * classified lap count becomes 10, so the replay ends there as if the race had. Location drops
 * the middle of each run of repeated positions (OpenF1 repeats a parked car's position ~4 times
 * a second), keeping its first and last, as `[ms after lights out, x, y]`.
 *
 *   npx tsx scripts/data/redFlagFixture.mts
 *
 * One-off: the fixture is committed and tests never reach OpenF1. A run sends ~14 requests, a
 * few seconds apart, well inside OpenF1's free limits.
 */
import fs from 'node:fs';
import path from 'node:path';

const OUT_FILE = path.join(import.meta.dirname, '../../src/test/fixtures/redFlagRace.json');
// Not through src/lib/openf1: the fixture holds OpenF1's raw rows, which its client would parse
// eslint-disable-next-line no-restricted-syntax
const BASE = 'https://api.openf1.org/v1';
const SESSION_KEY = 9205;
const DRIVERS = [1, 4, 14, 23, 16];
const LAST_LAP = 10;
// Lap 1's start is lights out; location from 10 s before it, as the app asks
const LEAD_IN_MS = 10_000;
const GAP_MS = 3000;
const RETRY_MS = 20_000;

type Row = Record<string, unknown>;

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const get = async (endpoint: string, query: string): Promise<Row[]> => {
  const url = `${BASE}/${endpoint}?session_key=${SESSION_KEY}${query}`;
  for (let attempt = 0; attempt < 3; attempt++) {
    await wait(GAP_MS);
    const response = await fetch(url);
    if (response.ok) return (await response.json()) as Row[];
    if (response.status === 404) return [];
    console.warn(`${response.status} for ${url}, retrying`);
    await wait(RETRY_MS);
  }
  throw new Error(`OpenF1 kept failing for ${url}`);
};

const byDriver = DRIVERS.map(driver => `&driver_number=${driver}`).join('');
const ms = (row: Row) => Date.parse(String(row.date));
const lapStart = (lap: Row) => Date.parse(String(lap.date_start));
const ours = (row: Row) => DRIVERS.includes(row.driver_number as number);

const main = async () => {
  const laps = (await get('laps', `${byDriver}&lap_number<=${LAST_LAP + 1}`)).filter(ours);
  const leaderLaps = laps.filter(lap => lap.driver_number === DRIVERS[0]);
  const lightsOut = Math.min(
    ...laps.filter(lap => lap.lap_number === 1 && lap.date_start).map(lapStart)
  );
  // The leader's lap after the last one starts: everything from then on is dropped
  const cut = lapStart(leaderLaps.find(lap => lap.lap_number === LAST_LAP + 1)!);
  const until = new Date(cut).toISOString();
  const before = (row: Row) => ms(row) < cut;

  const drivers = (await get('drivers', byDriver)).filter(ours);
  const position = (await get('position', `${byDriver}&date<${until}`)).filter(before);
  const intervals = (await get('intervals', `${byDriver}&date<${until}`)).filter(before);
  const stints = (await get('stints', byDriver))
    .filter(ours)
    .filter(stint => (stint.lap_start as number) <= LAST_LAP)
    .map(stint => ({ ...stint, lap_end: Math.min(stint.lap_end as number, LAST_LAP) }));
  const pit = (await get('pit', byDriver)).filter(ours).filter(before);
  const raceControl = (await get('race_control', '')).filter(before);
  const results = (await get('session_result', '')).filter(ours).map(result =>
    // Finishers took the flag after lap 10 of this replay
    result.dnf || result.dns || result.dsq
      ? result
      : { ...result, number_of_laps: LAST_LAP, duration: null, gap_to_leader: null }
  );
  // From the last reading before the replay starts, which the replay opens with
  const readings = (await get('weather', `&date<${until}`))
    .filter(before)
    .toSorted((a, b) => ms(a) - ms(b));
  const firstReading = readings.findLastIndex(row => ms(row) <= lightsOut - LEAD_IN_MS);
  const weather = readings.slice(Math.max(0, firstReading));

  const from = new Date(lightsOut - LEAD_IN_MS).toISOString();
  const location: Record<number, [number, number, number][]> = {};
  for (const driver of DRIVERS) {
    const samples = await get('location', `&driver_number=${driver}&date>=${from}&date<${until}`);
    const sorted = samples.toSorted((a, b) => ms(a) - ms(b));
    const same = (a: Row | undefined, b: Row) => a !== undefined && a.x === b.x && a.y === b.y;
    // The first and last of each run of repeats, so a parked car still spans the time it sat
    const moved = sorted
      .filter(
        (sample, index) => !same(sorted[index - 1], sample) || !same(sorted[index + 1], sample)
      )
      .map((sample): [number, number, number] => [
        ms(sample) - lightsOut,
        sample.x as number,
        sample.y as number
      ]);
    location[driver] = moved;
    console.log(`car ${driver}: ${samples.length} samples, ${moved.length} kept`);
  }

  const fixture = {
    sessionKey: SESSION_KEY,
    lightsOut: new Date(lightsOut).toISOString(),
    rows: {
      drivers,
      laps: laps.filter(lap => (lap.lap_number as number) <= LAST_LAP),
      position,
      intervals,
      stints,
      pit,
      race_control: raceControl,
      session_result: results,
      weather
    },
    location
  };
  fs.writeFileSync(OUT_FILE, `${JSON.stringify(fixture)}\n`);
  console.log(`Wrote ${OUT_FILE} (${(fs.statSync(OUT_FILE).size / 1024).toFixed(0)} KB)`);
};

await main();
