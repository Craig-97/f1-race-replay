/*
 * Pre-builds replays by requesting our own `/api/replays/<key>` URLs one at a time, so each lands
 * in that route's response cache (and the CDN's) and its timeline in the shared remote cache,
 * which a new instance reads too (and a deploy, if the cache keeps entries across deployments).
 */

// A cold build makes ~14-18 OpenF1 requests (14 for the race, plus the season lookup in the
// replay function). Starting one at most every 40 s keeps the run under OpenF1's 30 a
// minute, so each build finishes well inside the 50 s a cache fill may take. The first waits
// too, for the season lookup that listed the races.
const COLD_BUILD_GAP_MS = 40_000;
// Don't start another race with less time than a slow cold build left
const COLD_BUILD_ALLOWANCE_MS = 60_000;

// Served from a cache without building. STALE isn't: it starts a rebuild in the background,
// which spends OpenF1 requests like a cold build
const CACHED = new Set(['HIT', 'PRERENDER']);

// A race that always fails (bad data, say) mustn't hide every older one, so a failed race is
// skipped. This many failing in a row looks like OpenF1 being down, and ends the run
const MAX_FAILURES_IN_A_ROW = 3;

export interface PrebuildSummary {
  /* Built by this run (a stale answer counts: it rebuilds in the background) */
  built: number[];
  /* Already cached */
  cached: number[];
  /* Not replayable (yet), or unknown: 404 / 409 */
  skipped: number[];
  /* Races that failed (OpenF1 failing or busy) and were skipped, or stopped the run; if any */
  failed?: number[];
  /* Why the run ended before the last race */
  stopped?: 'time' | 'failure';
}

export interface PrebuildOptions {
  /* Session keys, newest race first */
  sessionKeys: number[];
  /* Where this deployment is served, e.g. "https://f1-race-replay.vercel.app" */
  origin: string;
  /* When the run must have finished (epoch ms) */
  deadline: number;
  fetch?: typeof fetch;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

const isCached = (response: Response) =>
  CACHED.has(response.headers.get('x-vercel-cache') ?? '') ||
  CACHED.has(response.headers.get('x-nextjs-cache') ?? '');

/* Requests each race's replay in turn until the time or OpenF1 runs out */
export const prebuildReplays = async ({
  sessionKeys,
  origin,
  deadline,
  fetch: fetchImpl = (...args) => fetch(...args),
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
    let response: Response;
    try {
      response = await fetchImpl(`${origin}/api/replays/${sessionKey}`, {
        cache: 'no-store',
        signal: AbortSignal.timeout(deadline - started)
      });
    } catch {
      // Out of time (the build carries on and is cached), or the network failed
      return { ...summary, failed: [...(summary.failed ?? []), sessionKey], stopped: 'failure' };
    }
    // Only the status matters here; the body is the timeline
    await response.body?.cancel();

    const cached = isCached(response);
    // Anything not served from a cache may have cost a build's worth of OpenF1 requests (a 409
    // for incomplete data does), so the next request waits for the gap
    if (!cached) lastColdStart = started;

    if (response.ok) (cached ? summary.cached : summary.built).push(sessionKey);
    else if (response.status === 404 || response.status === 409) summary.skipped.push(sessionKey);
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
