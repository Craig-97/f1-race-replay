import 'server-only';
import { z } from 'zod';
import { OpenF1Error } from './error';
import { buildQuery, QueryParams } from './query';
import { ENDPOINT_SCHEMAS, Endpoint, EndpointRow, MAX_BAD_ROW_SHARE } from './schemas';
import { createThrottle } from './throttle';
import { currentOpenF1Fill, recordOpenF1Attempt } from './usage';

/*
 * OpenF1's free limits: 3 requests a second and 30 a minute. The 3 may go out together, so a page
 * that needs two or three requests waits for the slowest, not for each in turn. OpenF1 doesn't
 * limit how many are open: 8 at once lets all of one timeline's requests overlap (a location
 * request takes ~5 s) and still bounds what a burst of builds holds in memory.
 */
const LIMITS = { concurrency: 8, perSecond: 3, perMinute: 30 };

const BASE_URL = 'https://api.openf1.org/v1';
const MAX_RETRIES = 3;
const BACKOFF_MS = 1000;
const MAX_RETRY_WAIT_MS = 60_000;
const TIMEOUT_MS = 60_000;
// OpenF1 answers 404 with this body when a filter matches no rows
const NO_RESULTS = 'No results found.';

interface RawResponse {
  status: number;
  retryAfter: string | null;
  body: string;
}

interface ClientOptions {
  fetch?: typeof fetch;
  sleep?: (ms: number, options: { signal?: AbortSignal }) => Promise<void>;
  concurrency?: number;
  minGap?: number;
  perSecond?: number;
  perMinute?: number;
  /* A throttle to share with other clients, in place of the limits above */
  schedule?: Schedule;
}

type Schedule = ReturnType<typeof createThrottle>;

/* Waits `ms`, or ends early (and stops its timer) when the signal aborts */
const wait = (ms: number, { signal }: { signal?: AbortSignal }) =>
  new Promise<void>(resolve => {
    const done = () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal?.addEventListener('abort', done, { once: true });
  });

/* Settles with `promise`, or rejects with the signal's reason as soon as it aborts */
const untilAborted = <T>(promise: Promise<T>, { signal }: { signal?: AbortSignal }) => {
  if (!signal) return promise;
  if (signal.aborted) return Promise.reject(signal.reason as unknown);
  return new Promise<T>((resolve, reject) => {
    const abort = () => reject(signal.reason as unknown);
    signal.addEventListener('abort', abort, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', abort));
  });
};

// OpenF1 also answers 422 to large requests while it's busy (the same request succeeds later)
const isRetryable = (status: number) => status === 429 || status === 422 || status >= 500;

/* Honours `Retry-After` (seconds or an HTTP date), otherwise backs off 1 s, 2 s, 4 s */
const retryDelay = (retryAfter: string | null, attempt: number) => {
  if (retryAfter) {
    const seconds = Number(retryAfter);
    const ms = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(retryAfter) - Date.now();
    if (Number.isFinite(ms)) return Math.min(Math.max(ms, 0), MAX_RETRY_WAIT_MS);
  }
  return BACKOFF_MS * 2 ** attempt;
};

const parseJson = (body: string, url: string) => {
  try {
    return JSON.parse(body) as unknown;
  } catch (error) {
    throw new OpenF1Error(`OpenF1 sent invalid JSON for ${url}`, { cause: error });
  }
};

const isNoResults = (response: RawResponse) => {
  if (response.status !== 404) return false;
  try {
    return (JSON.parse(response.body) as { detail?: unknown }).detail === NO_RESULTS;
  } catch {
    return false;
  }
};

const describeIssues = (error: z.ZodError) =>
  error.issues
    .slice(0, 3)
    .map(issue => `${issue.path.join('.')}: ${issue.message}`)
    .join('; ');

const parseOrThrow = <T extends z.ZodType>(
  schema: T,
  { body, endpoint }: { body: unknown; endpoint: Endpoint }
): z.output<T> => {
  const result = schema.safeParse(body);
  if (result.success) return result.data;
  throw new OpenF1Error(`Unexpected OpenF1 ${endpoint} data: ${describeIssues(result.error)}`, {
    cause: result.error
  });
};

/*
 * How many of `total` rows may be bad: `share` of them rounded down, at least one, but never all
 * of them unless the share is 1 (all bad is a format change, not a stray row)
 */
const badRowAllowance = (total: number, { share }: { share: number }) =>
  share >= 1 ? total : Math.min(Math.max(1, Math.floor(total * share)), total - 1);

interface GoodRowsOptions {
  rows: unknown[];
  url: string;
  maxBadShare: number;
}

/*
 * Parses each row on its own, keeping the ones that match and warning about the rest. Throws
 * when more rows are bad than `maxBadShare` allows.
 */
const parseGoodRows = <E extends Endpoint>(
  endpoint: E,
  { rows, url, maxBadShare }: GoodRowsOptions
) => {
  const parsed: EndpointRow<E>[] = [];
  // Only the first three bad rows are described: a format change can make every row bad
  const firstIssues: string[] = [];
  let skipped = 0;
  let firstError: z.ZodError | undefined;
  rows.forEach((row, index) => {
    const result = ENDPOINT_SCHEMAS[endpoint].safeParse(row);
    if (result.success) {
      parsed.push(result.data as EndpointRow<E>);
      return;
    }
    skipped++;
    firstError ??= result.error;
    if (firstIssues.length < 3) firstIssues.push(`${index}: ${describeIssues(result.error)}`);
  });
  if (skipped === 0) return parsed;

  const issues = firstIssues.join('; ');
  if (skipped > badRowAllowance(rows.length, { share: maxBadShare })) {
    throw new OpenF1Error(
      `Unexpected OpenF1 ${endpoint} data: ${skipped} of ${rows.length} rows bad from ${url} (${issues})`,
      { cause: firstError }
    );
  }
  console.warn(
    `Skipped ${skipped} of ${rows.length} OpenF1 ${endpoint} rows from ${url} (${issues})`
  );
  return parsed;
};

/*
 * Builds an OpenF1 fetcher: throttled (shared by every call through it), retrying 429, 422 and 5xx,
 * and parsing each endpoint's rows into our types. Tests create their own; the app uses
 * `openf1Fetch` below.
 */
export const createOpenF1Fetch = ({
  fetch: fetchImpl = (...args) => fetch(...args),
  sleep = wait,
  concurrency = LIMITS.concurrency,
  minGap = 0,
  perSecond = LIMITS.perSecond,
  perMinute = LIMITS.perMinute,
  schedule = createThrottle({ concurrency, minGap, perSecond, perMinute })
}: ClientOptions = {}) => {
  /*
   * One attempt. The body is read inside the throttled task, so a large download still counts as
   * running. `sent` says whether it reached the network: a task dropped from the queue didn't.
   */
  const request = async (url: string, { signal }: { signal?: AbortSignal }) => {
    let sent = false;
    try {
      const response = await schedule<RawResponse>(
        async () => {
          sent = true;
          const response = await fetchImpl(url, {
            headers: { accept: 'application/json' },
            signal: signal
              ? AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)])
              : AbortSignal.timeout(TIMEOUT_MS)
          });
          return {
            status: response.status,
            retryAfter: response.headers.get('retry-after'),
            body: await response.text()
          };
        },
        { signal }
      );
      return { sent, response };
    } catch (error) {
      return { sent, error };
    }
  };

  const cancelled = (url: string, signal: AbortSignal) =>
    new OpenF1Error(`OpenF1 request cancelled: ${url}`, { cause: signal.reason });

  /*
   * Sends `url`, retrying 429, 422, 5xx and network failures up to 3 times. Inside a fill (see
   * `measureOpenF1Usage`) each retry of a failure also spends one of the fill's, and the request is
   * cancelled (queued, in flight or waiting to retry) when the fill ends. A 429 spends none:
   * OpenF1 is up and says when to come back, which happens whenever other builds share the limit.
   */
  const fetchWithRetry = async (url: string, endpoint: Endpoint) => {
    const fill = currentOpenF1Fill();
    const signal = fill?.signal;
    const mayRetry = (attempt: number, { status }: { status?: number } = {}) =>
      attempt < MAX_RETRIES && (!fill || status === 429 || fill.takeRetry());

    for (let attempt = 0; ; attempt++) {
      if (signal?.aborted) throw cancelled(url, signal);
      const { sent, response, error } = await request(url, { signal });
      if (signal?.aborted) {
        if (sent) recordOpenF1Attempt({ endpoint, attempt });
        throw cancelled(url, signal);
      }
      if (!response) {
        recordOpenF1Attempt({ endpoint, attempt });
        if (!mayRetry(attempt)) {
          throw new OpenF1Error(`OpenF1 request failed: ${url}`, { cause: error });
        }
        await untilAborted(sleep(retryDelay(null, attempt), { signal }), { signal }).catch(
          () => undefined
        );
        continue;
      }
      recordOpenF1Attempt({
        endpoint,
        attempt,
        status: response.status,
        retryAfter: response.retryAfter,
        bytes: response.body.length
      });
      if (!isRetryable(response.status) || !mayRetry(attempt, { status: response.status }))
        return response;
      await untilAborted(sleep(retryDelay(response.retryAfter, attempt), { signal }), {
        signal
      }).catch(() => undefined);
    }
  };

  return async <E extends Endpoint>(
    endpoint: E,
    params: QueryParams = {}
  ): Promise<EndpointRow<E>[]> => {
    // An empty list would drop the filter and ask for every row OpenF1 has
    if (Object.values(params).some(value => Array.isArray(value) && value.length === 0)) return [];

    const query = buildQuery(params);
    const url = `${BASE_URL}/${endpoint}${query ? `?${query}` : ''}`;
    const response = await fetchWithRetry(url, endpoint);

    if (isNoResults(response)) return [];
    if (response.status < 200 || response.status >= 300) {
      throw new OpenF1Error(`OpenF1 responded ${response.status} for ${url}`, {
        status: response.status
      });
    }

    const body = parseJson(response.body, url);
    const maxBadShare = MAX_BAD_ROW_SHARE[endpoint];
    if (maxBadShare !== undefined) {
      const rows = parseOrThrow(z.array(z.unknown()), { body, endpoint });
      return parseGoodRows(endpoint, { rows, url, maxBadShare });
    }
    return parseOrThrow(z.array(ENDPOINT_SCHEMAS[endpoint]), {
      body,
      endpoint
    }) as EndpointRow<E>[];
  };
};

/*
 * One throttle per process, held on `globalThis`: Next bundles this module separately for pages
 * and route handlers, and two copies counting apart would each allow 30 requests a minute
 */
const shared = globalThis as typeof globalThis & { openf1Schedule?: Schedule };
const appSchedule = (shared.openf1Schedule ??= createThrottle(LIMITS));

/* The app's OpenF1 fetcher, inside OpenF1's free limits (see `LIMITS`) */
export const openf1Fetch = createOpenF1Fetch({ schedule: appSchedule });
