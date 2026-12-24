import 'server-only';
import { getReplayTimeline, ReplayResult } from '~/lib/data';
import { openF1RequestCount } from '~/lib/openf1';

/*
 * Pre-builds replays one at a time through the data layer (`getReplayTimeline`), so each timeline
 * lands in the shared remote cache, which a new instance reads too (and a deploy, if the cache
 * keeps entries across deployments). Not through our own `/api/replays/<key>` URL: Deployment
 * Protection could answer that with a 401, and each build is the same cached fill either way. A
 * visitor's first request for a race then runs the route once and reads the timeline from the
 * cache, without asking OpenF1.
 */

// A cold build makes ~16-20 OpenF1 requests: ~16 for the race, plus up to 4 when its season isn't
// committed and not cached yet. Starting one at most every 40 s keeps the run under OpenF1's 30 a
// minute. The first waits too, for the season lookup that listed the races.
const COLD_BUILD_GAP_MS = 40_000;
// Don't start another race with less time than a slow cold build left: one still running when
// the run's function ends is lost (a cold build normally takes ~20 s)
const COLD_BUILD_ALLOWANCE_MS = 60_000;

// A race that always fails (bad data, say) mustn't hide every older one, so a failed race is
// skipped. This many failing in a row looks like OpenF1 being down, and ends the run
const MAX_FAILURES_IN_A_ROW = 3;

export interface PrebuildSummary {
  /* Built by this run, or stale and rebuilding in the background */
  built: number[];
  /* Already cached and fresh (an earlier race's background rebuild may have sent requests) */
  cached: number[];
  /* Unknown, not finished, or not replayable (yet) */
  skipped: number[];
  /* Races that failed (OpenF1 failing or busy) and were skipped, or stopped the run; if any */
  failed?: number[];
  /* Why the run ended before the last race: out of time, OpenF1 failing, or no race list */
  stopped?: 'time' | 'failure' | 'seasons';
}

/* One race's replay, and how many OpenF1 requests the process sent while it ran */
interface ReplayAttempt {
  result: ReplayResult;
  requests: number;
}

export interface PrebuildOptions {
  /* Session keys, newest race first */
  sessionKeys: number[];
  /* When the run must have finished (epoch ms) */
  deadline: number;
  /* Gets one race's replay; `getReplayTimeline`, counted, when not given */
  replay?: (sessionKey: number) => Promise<ReplayAttempt>;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

/*
 * The replay through the data layer, and the OpenF1 requests the process sent while it ran: a
 * build's, a visitor's build in this instance, or an earlier race's background rebuild. They set
 * the wait before the next race; whether this race was built comes from `builtAt` and `staleAt`
 * on the result (a stale entry sends none before it answers, and rebuilds in the background).
 */
const replayCounted = async (sessionKey: number): Promise<ReplayAttempt> => {
  const before = openF1RequestCount();
  const result = await getReplayTimeline(sessionKey);
  return { result, requests: openF1RequestCount() - before };
};

/* The attempt, or null if it is still running after `ms` */
const within = async (attempt: Promise<ReplayAttempt>, ms: number) => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>(resolve => (timer = setTimeout(() => resolve(null), ms)));
  try {
    return await Promise.race([attempt, timeout]);
  } finally {
    clearTimeout(timer);
  }
};

/* Builds each race's replay in turn until the time or OpenF1 runs out */
export const prebuildReplays = async ({
  sessionKeys,
  deadline,
  replay = replayCounted,
  now = Date.now,
  sleep = wait
}: PrebuildOptions): Promise<PrebuildSummary> => {
  const summary: PrebuildSummary = { built: [], cached: [], skipped: [] };
  let lastColdStart = now();
  let failuresInARow = 0;

  for (const sessionKey of sessionKeys) {
    const gap = lastColdStart + COLD_BUILD_GAP_MS - now();
    if (gap > 0) await sleep(gap);
    if (deadline - now() < COLD_BUILD_ALLOWANCE_MS) return { ...summary, stopped: 'time' };

    const started = now();
    const attempt = await within(replay(sessionKey), deadline - started);
    // Still building at the deadline: the function ends with it, so nothing is kept
    if (!attempt) {
      return { ...summary, failed: [...(summary.failed ?? []), sessionKey], stopped: 'failure' };
    }
    const { result, requests } = attempt;
    const entry: { builtAt?: number; staleAt?: number } =
      result.ok || result.reason === 'unavailable' ? result : {};
    // A stale entry is served at once and rebuilt in the background, which costs a build's
    // requests after the answer came back
    const servedStale = entry.staleAt !== undefined && entry.staleAt <= started;
    // Anything that asked OpenF1 may have cost a build's worth of requests (finding the data
    // incomplete does too), or is about to, so the next race waits for the gap. The requests may
    // be an earlier race's background rebuild, so that alone doesn't make this race built
    const cold = requests > 0 || servedStale;
    if (cold) lastColdStart = started;
    // Built by this read: its entry was made during it, or it was stale and is rebuilding.
    // Requests are all there is to go by for an entry cached without `builtAt`
    const builtNow = entry.builtAt === undefined ? cold : entry.builtAt >= started || servedStale;

    if (result.ok) (builtNow ? summary.built : summary.cached).push(sessionKey);
    else if (result.reason !== 'failed') summary.skipped.push(sessionKey);
    else {
      summary.failed = [...(summary.failed ?? []), sessionKey];
      failuresInARow += 1;
      if (failuresInARow >= MAX_FAILURES_IN_A_ROW) return { ...summary, stopped: 'failure' };
      continue;
    }
    failuresInARow = 0;
  }
  return summary;
};
