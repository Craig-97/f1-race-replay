import 'server-only';
import { z } from 'zod';
import { buildQuery, QueryParams } from './query';
import { ENDPOINT_SCHEMAS, Endpoint, EndpointRow } from './schemas';
import { createThrottle } from './throttle';

const BASE_URL = 'https://api.openf1.org/v1';
const MAX_RETRIES = 3;
const BACKOFF_MS = 1000;
const MAX_RETRY_WAIT_MS = 60_000;
const TIMEOUT_MS = 60_000;
// OpenF1 answers 404 with this body when a filter matches no rows
const NO_RESULTS = 'No results found.';

export class OpenF1Error extends Error {
  readonly status?: number;

  constructor(message: string, options: { status?: number; cause?: unknown } = {}) {
    super(message, { cause: options.cause });
    this.name = 'OpenF1Error';
    this.status = options.status;
  }
}

interface RawResponse {
  status: number;
  retryAfter: string | null;
  body: string;
}

interface ClientOptions {
  fetch?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  concurrency?: number;
  minGap?: number;
  perMinute?: number;
  /* A throttle to share with other clients, in place of the three limits above */
  schedule?: Schedule;
}

type Schedule = ReturnType<typeof createThrottle>;

const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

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

/*
 * Builds an OpenF1 fetcher: throttled (shared by every call through it), retrying 429, 422 and 5xx,
 * and parsing each endpoint's rows into our types. Tests create their own; the app uses
 * `openf1Fetch` below.
 */
export const createOpenF1Fetch = ({
  fetch: fetchImpl = (...args) => fetch(...args),
  sleep = wait,
  concurrency = 3,
  minGap = 350,
  perMinute = 30,
  schedule = createThrottle({ concurrency, minGap, perMinute })
}: ClientOptions = {}) => {
  // The body is read inside the throttled task, so a large download still counts as running
  const request = (url: string) =>
    schedule<RawResponse>(async () => {
      const response = await fetchImpl(url, {
        headers: { accept: 'application/json' },
        signal: AbortSignal.timeout(TIMEOUT_MS)
      });
      return {
        status: response.status,
        retryAfter: response.headers.get('retry-after'),
        body: await response.text()
      };
    });

  const fetchWithRetry = async (url: string) => {
    for (let attempt = 0; ; attempt++) {
      const canRetry = attempt < MAX_RETRIES;
      let response: RawResponse;
      try {
        response = await request(url);
      } catch (error) {
        if (!canRetry) throw new OpenF1Error(`OpenF1 request failed: ${url}`, { cause: error });
        await sleep(retryDelay(null, attempt));
        continue;
      }
      if (!isRetryable(response.status) || !canRetry) return response;
      await sleep(retryDelay(response.retryAfter, attempt));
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
    const response = await fetchWithRetry(url);

    if (isNoResults(response)) return [];
    if (response.status < 200 || response.status >= 300) {
      throw new OpenF1Error(`OpenF1 responded ${response.status} for ${url}`, {
        status: response.status
      });
    }

    const result = z.array(ENDPOINT_SCHEMAS[endpoint]).safeParse(parseJson(response.body, url));
    if (!result.success) {
      const issues = result.error.issues
        .slice(0, 3)
        .map(issue => `${issue.path.join('.')}: ${issue.message}`);
      throw new OpenF1Error(`Unexpected OpenF1 ${endpoint} data: ${issues.join('; ')}`, {
        cause: result.error
      });
    }
    return result.data as EndpointRow<E>[];
  };
};

/*
 * One throttle per process, held on `globalThis`: Next bundles this module separately for pages
 * and route handlers, and two copies counting apart would each allow 30 requests a minute
 */
const shared = globalThis as typeof globalThis & { openf1Schedule?: Schedule };
const appSchedule = (shared.openf1Schedule ??= createThrottle({
  concurrency: 3,
  minGap: 350,
  perMinute: 30
}));

/*
 * The app's OpenF1 fetcher, inside OpenF1's free limits (3 requests a second, 30 a minute): at
 * most 3 at once, starts at least 350 ms apart and no more than 30 in any minute
 */
export const openf1Fetch = createOpenF1Fetch({ schedule: appSchedule });
