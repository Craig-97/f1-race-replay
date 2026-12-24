import 'server-only';
import fs from 'node:fs';
import path from 'node:path';
import { brotliDecompressSync } from 'node:zlib';
import { REPLAY_VERSION, ReplayTimeline } from '~/lib/replay';
import {
  ClassificationRow,
  FastestLapRow,
  LapHistory,
  QualifyingRow,
  RaceStandings,
  WeekendResults
} from '~/lib/season';

/*
 * The races of the last three finished seasons (`raceDataSeasons`) from src/data/races, written by
 * `npm run data:races`: each one's replay timeline (`<session key>.v<version>.br`, brotli JSON) and what its results
 * tabs show (`<session key>.json`), and for a Grand Prix its weekend's other sessions
 * (`<session key>.weekend.json`). They need no OpenF1 request and no cache, so nobody waits for
 * a first build. A race without a file is built from OpenF1, and so is every one after a
 * `REPLAY_VERSION` bump until the script has run again: older files no longer match the name.
 *
 * Read synchronously on purpose: that finishes during a prerender, where an async read outside
 * `'use cache'` would count as request-time data. next.config.ts ships the files with each route
 * (`outputFileTracingIncludes`).
 */
const DIR = path.join(process.cwd(), 'src/data/races');
const REPLAY_SUFFIX = `.v${REPLAY_VERSION}.br`;

/* A part OpenF1 has no final data for is left out, and asked for as for any other race */
export interface CommittedResults {
  classification?: ClassificationRow[];
  fastestLaps?: FastestLapRow[];
  standings?: RaceStandings;
  qualifying?: QualifyingRow[];
  laps?: LapHistory;
}

const read = (file: string) => {
  try {
    return fs.readFileSync(path.join(DIR, file));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw error;
  }
};

export const getCommittedReplay = (sessionKey: number): ReplayTimeline | undefined => {
  const file = read(`${sessionKey}${REPLAY_SUFFIX}`);
  return file && (JSON.parse(brotliDecompressSync(file).toString()) as ReplayTimeline);
};

export const getCommittedResults = (sessionKey: number): CommittedResults => {
  const file = read(`${sessionKey}.json`);
  return file ? (JSON.parse(file.toString()) as CommittedResults) : {};
};

/* The race weekend's practice and sprint qualifying, in a file of their own: few pages read them */
export const getCommittedWeekend = (sessionKey: number): WeekendResults | undefined => {
  const file = read(`${sessionKey}.weekend.json`);
  return file && (JSON.parse(file.toString()) as WeekendResults);
};

/* The session keys of every race with a committed replay */
export const committedReplayKeys = (): number[] =>
  fs.existsSync(DIR)
    ? fs
        .readdirSync(DIR)
        .filter(file => file.endsWith(REPLAY_SUFFIX))
        .map(file => Number(file.slice(0, -REPLAY_SUFFIX.length)))
    : [];
