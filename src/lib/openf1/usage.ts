import 'server-only';
import { AsyncLocalStorage } from 'node:async_hooks';

/*
 * Retries of failures one fill's required requests may spend in all, on top of each request's
 * first try. Cancelling at the fill's end already stops an outage after a required request's 4
 * tries; this bounds one that spreads over many requests. Optional requests (weather, pit stops)
 * run `outsideRetryBudget`, so they neither spend it nor go without retries when it's spent.
 */
const RETRY_BUDGET = 12;
/*
 * How long a fill's requests may run, from the `measureOpenF1Usage` call, before they're
 * cancelled. During `next build`, Next stops a cache fill after 90% of
 * `staticPageGenerationTimeout` (162 s), and the measured work starts each fill here, so a slow
 * fill fails with our error rather than Next's. That bounds each fill, not a route: the replay
 * route's prerender runs a season fill and then a timeline fill, each with its own 150 s. At
 * request time it also keeps a fill under the 300 s `maxDuration` of the replay route and the
 * pages. A busy but healthy OpenF1 rarely needs longer (a build is ~14 requests at 30 a minute),
 * and a single deadline keeps the phase out of the cached code: Next keys durable entries on the
 * env vars that code reads, so reading `NEXT_PHASE` here would split build-time entries from
 * request-time ones.
 */
const DEADLINE_MS = 150_000;

interface Usage {
  scope: string;
  key: string | number;
  requests: number;
  retries: number;
  rateLimited: number;
  /* Response bodies as decoded text (characters, so about bytes for JSON), not gzipped transfer */
  bytes: number;
  /* Aborts when the fill ends or reaches its deadline */
  signal: AbortSignal;
}

/*
 * What the current request runs inside: its fill's usage, and the retry budget it spends from
 * (null outside it, see `outsideRetryBudget`)
 */
interface FillContext {
  usage: Usage;
  budget: { left: number } | null;
}

interface MeasureOptions<T> {
  /* What is being filled, e.g. "timeline" or "season" */
  scope: string;
  /* Which one: a session key, a year, a race slug */
  key: string | number;
  /* How a successful fill ended; "ok" when not given. A thrown error is "error". */
  outcome?: (value: T) => string;
  /* Retries the whole fill may spend; 12 when not given */
  retryBudget?: number;
  /* Milliseconds before the fill's requests are cancelled; 150 s when not given */
  deadline?: number;
}

const storage = new AsyncLocalStorage<FillContext>();

/*
 * Every OpenF1 request sent through this copy of the module (each try counts). Next bundles one
 * copy for the route handlers and one for the pages, so the cron's count includes other route
 * handlers' requests but not the pages'. The cron reads it before and after a replay to tell one
 * served from the cache from one that was built.
 */
let requestsSent = 0;
export const openF1RequestCount = () => requestsSent;

/*
 * Runs `work` as one fill with its own OpenF1 usage counter, then logs one `OpenF1 usage` line if
 * it sent any request. The fill also bounds its requests (see `client.ts`): it spends at most
 * `retryBudget` retries in all, and when it ends or reaches its deadline, its requests still
 * queued are dropped and those in flight aborted. Fills don't nest: a measured fill inside another
 * counts, and is bounded, only for itself. The result or error passes through unchanged.
 */
export const measureOpenF1Usage = async <T>(
  work: () => Promise<T>,
  {
    scope,
    key,
    outcome = () => 'ok',
    retryBudget = RETRY_BUDGET,
    deadline = DEADLINE_MS
  }: MeasureOptions<T>
): Promise<T> => {
  const controller = new AbortController();
  const usage: Usage = {
    scope,
    key,
    requests: 0,
    retries: 0,
    rateLimited: 0,
    bytes: 0,
    signal: controller.signal
  };
  const started = performance.now();
  const log = (result: string) => {
    if (usage.requests === 0) return;
    console.log(
      'OpenF1 usage',
      JSON.stringify({
        scope,
        key,
        outcome: result,
        ms: Math.round(performance.now() - started),
        requests: usage.requests,
        retries: usage.retries,
        rateLimited: usage.rateLimited,
        kb: Math.round(usage.bytes / 1024)
      })
    );
  };

  const timer = setTimeout(
    () => controller.abort(new Error(`${scope} ${key} ran past its ${deadline / 1000} s deadline`)),
    deadline
  );
  let value: T;
  try {
    value = await storage.run({ usage, budget: { left: retryBudget } }, work);
  } catch (error) {
    log('error');
    throw error;
  } finally {
    clearTimeout(timer);
    controller.abort(new Error(`${scope} ${key} ended`));
  }
  log(outcome(value));
  return value;
};

/*
 * Runs `work` inside the current fill, but outside its retry budget: its requests still count on
 * the fill's usage line and are still cancelled with it, but their retries don't spend the
 * budget, and an empty budget doesn't stop them (each request keeps the client's own cap). For
 * requests the fill can do without, so their failures don't starve the required ones and the
 * required ones' failures don't cost them their retries. Outside a fill it just runs `work`.
 */
export const outsideRetryBudget = <T>(work: () => Promise<T>): Promise<T> => {
  const context = storage.getStore();
  if (!context) return work();
  return storage.run({ usage: context.usage, budget: null }, work);
};

/*
 * The current fill's cancellation signal and retry budget, if a request runs inside one.
 * `takeRetry` spends one retry and says whether there was one to spend (always true outside the
 * budget).
 */
export const currentOpenF1Fill = () => {
  const context = storage.getStore();
  if (!context) return undefined;
  const { usage, budget } = context;
  return {
    signal: usage.signal,
    takeRetry: () => {
      if (!budget) return true;
      if (budget.left <= 0) return false;
      budget.left--;
      return true;
    }
  };
};

/*
 * Records one request attempt in the current measurement, if any: a retry when it isn't the
 * first, its body size, and a 429 (which also warns, measured or not)
 */
export const recordOpenF1Attempt = ({
  endpoint,
  attempt,
  status,
  retryAfter,
  bytes
}: {
  endpoint: string;
  /* 0 for the first try */
  attempt: number;
  /* Absent when the request failed before a response */
  status?: number;
  retryAfter?: string | null;
  /* The decoded body's length */
  bytes?: number;
}) => {
  requestsSent++;
  const usage = storage.getStore()?.usage;
  if (usage) {
    usage.requests++;
    if (attempt > 0) usage.retries++;
    if (status === 429) usage.rateLimited++;
    usage.bytes += bytes ?? 0;
  }
  if (status === 429) {
    console.warn(
      'OpenF1 rate limited',
      JSON.stringify({
        scope: usage?.scope,
        key: usage?.key,
        endpoint,
        attempt: attempt + 1,
        retryAfter: retryAfter ?? null
      })
    );
  }
};
