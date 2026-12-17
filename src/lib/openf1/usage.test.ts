// @vitest-environment node
import { createOpenF1Fetch } from './client';
import { OpenF1Error } from './error';
import position from './fixtures/position.json';
import { measureOpenF1Usage, openF1RequestCount } from './usage';

const json = (body: unknown, init: ResponseInit = {}) =>
  new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' }, ...init });

const rateLimited = (retryAfter: string) =>
  json({ detail: 'Too many requests' }, { status: 429, headers: { 'retry-after': retryAfter } });

/* A client whose fetch answers with `responses` in turn and whose sleeps resolve at once */
const setup = (...responses: Response[]) => {
  const fetchMock = vi.fn<typeof fetch>();
  responses.forEach(response => fetchMock.mockResolvedValueOnce(response));
  const openf1Fetch = createOpenF1Fetch({
    fetch: fetchMock,
    sleep: () => Promise.resolve(),
    minGap: 0
  });
  return { openf1Fetch, fetchMock };
};

interface UsageLine {
  scope: string;
  key: string | number;
  outcome: string;
  ms: number;
  requests: number;
  retries: number;
  rateLimited: number;
  kb: number;
}

/* The parsed JSON of every line logged with this label so far */
const logged = <T = Record<string, unknown>>(spy: ReturnType<typeof vi.spyOn>, label: string) =>
  (spy.mock.calls as unknown[][])
    .filter(call => call[0] === label)
    .map(call => JSON.parse(call[1] as string) as T);

const usageLines = (spy: ReturnType<typeof vi.spyOn>) => logged<UsageLine>(spy, 'OpenF1 usage');
const rateLimitWarnings = (spy: ReturnType<typeof vi.spyOn>) => logged(spy, 'OpenF1 rate limited');

describe('measureOpenF1Usage', () => {
  let log: ReturnType<typeof vi.spyOn>;
  let warn: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => vi.restoreAllMocks());

  it('logs one line with the requests, retries, 429s and size of a fill', async () => {
    const { openf1Fetch } = setup(rateLimited('1'), json(position), json(position));

    const rows = await measureOpenF1Usage(
      async () => {
        await openf1Fetch('position', { session_key: 1 });
        return openf1Fetch('position', { session_key: 2 });
      },
      { scope: 'timeline', key: 9165, outcome: value => `built-${value.length}` }
    );

    expect(rows).toHaveLength(3);
    const lines = usageLines(log);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({
      scope: 'timeline',
      key: 9165,
      outcome: 'built-3',
      requests: 3,
      retries: 1,
      rateLimited: 1
    });
    expect(lines[0].ms).toBeGreaterThanOrEqual(0);
  });

  it('adds up the kilobytes downloaded, to a whole number', async () => {
    // Padded with trailing whitespace, which is still valid JSON, to exactly `kb` kilobytes
    const padded = (kb: number) => new Response(JSON.stringify(position).padEnd(kb * 1024));
    const { openf1Fetch } = setup(padded(40), padded(2.6));

    await measureOpenF1Usage(
      async () => {
        await openf1Fetch('position', { session_key: 1 });
        await openf1Fetch('position', { session_key: 2 });
      },
      { scope: 'timeline', key: 9165 }
    );

    expect(usageLines(log)[0].kb).toBe(43);
  });

  it('warns once per 429 with the endpoint, attempt and fill', async () => {
    const { openf1Fetch } = setup(rateLimited('5'), rateLimited('7'), json(position));

    await measureOpenF1Usage(() => openf1Fetch('position', { session_key: 1 }), {
      scope: 'season',
      key: 2025
    });

    expect(rateLimitWarnings(warn)).toEqual([
      { scope: 'season', key: 2025, endpoint: 'position', attempt: 1, retryAfter: '5' },
      { scope: 'season', key: 2025, endpoint: 'position', attempt: 2, retryAfter: '7' }
    ]);
  });

  it('warns about a 429 outside any measurement, and logs no usage', async () => {
    const { openf1Fetch } = setup(rateLimited('3'), json(position));

    await openf1Fetch('position', { session_key: 1 });

    expect(usageLines(log)).toEqual([]);
    expect(rateLimitWarnings(warn)).toEqual([
      { endpoint: 'position', attempt: 1, retryAfter: '3' }
    ]);
  });

  it('logs nothing for a fill that sent no request', async () => {
    const { openf1Fetch, fetchMock } = setup();

    // An empty filter list returns [] without asking OpenF1
    await measureOpenF1Usage(() => openf1Fetch('position', { session_key: [] }), {
      scope: 'season',
      key: 2019
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(usageLines(log)).toEqual([]);
  });

  it('logs an error outcome with the counts so far and rethrows the same error', async () => {
    const { openf1Fetch } = setup(
      json({}, { status: 503 }),
      json({}, { status: 502 }),
      json({}, { status: 500 }),
      json({}, { status: 500 })
    );

    const error = await measureOpenF1Usage(() => openf1Fetch('position', { session_key: 1 }), {
      scope: 'timeline',
      key: 9165
    }).catch(e => e);

    expect(error).toBeInstanceOf(OpenF1Error);
    expect(usageLines(log)).toEqual([
      expect.objectContaining({ outcome: 'error', requests: 4, retries: 3, rateLimited: 0 })
    ]);
  });

  it('counts network failures as requests', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(new TypeError('fetch failed'))
      .mockResolvedValueOnce(json(position));
    const openf1Fetch = createOpenF1Fetch({
      fetch: fetchMock,
      sleep: () => Promise.resolve(),
      minGap: 0
    });

    await measureOpenF1Usage(() => openf1Fetch('position', { session_key: 1 }), {
      scope: 'timeline',
      key: 1
    });

    expect(usageLines(log)).toEqual([
      expect.objectContaining({ outcome: 'ok', requests: 2, retries: 1 })
    ]);
  });

  it('keeps concurrent fills apart', async () => {
    const fetchMock = vi.fn<typeof fetch>(() => Promise.resolve(json(position)));
    const openf1Fetch = createOpenF1Fetch({ fetch: fetchMock, minGap: 0 });

    await Promise.all([
      measureOpenF1Usage(
        () =>
          Promise.all([
            openf1Fetch('position', { session_key: 1 }),
            openf1Fetch('position', { session_key: 2 }),
            openf1Fetch('position', { session_key: 3 })
          ]),
        { scope: 'timeline', key: 'a' }
      ),
      measureOpenF1Usage(() => openf1Fetch('position', { session_key: 4 }), {
        scope: 'timeline',
        key: 'b'
      })
    ]);

    const byKey = Object.fromEntries(usageLines(log).map(line => [line.key, line.requests]));
    expect(byKey).toEqual({ a: 3, b: 1 });
  });

  it("doesn't add a nested fill's requests to the outer one", async () => {
    const fetchMock = vi.fn<typeof fetch>(() => Promise.resolve(json(position)));
    const openf1Fetch = createOpenF1Fetch({ fetch: fetchMock, minGap: 0 });

    await measureOpenF1Usage(
      async () => {
        await openf1Fetch('position', { session_key: 1 });
        await measureOpenF1Usage(() => openf1Fetch('position', { session_key: 2 }), {
          scope: 'season',
          key: 2023
        });
      },
      { scope: 'timeline', key: 9165 }
    );

    expect(usageLines(log).map(({ scope, requests }) => ({ scope, requests }))).toEqual([
      { scope: 'season', requests: 1 },
      { scope: 'timeline', requests: 1 }
    ]);
  });

  it('counts a 404 "No results found." as one request and returns []', async () => {
    const { openf1Fetch } = setup(json({ detail: 'No results found.' }, { status: 404 }));

    const rows = await measureOpenF1Usage(() => openf1Fetch('position', { session_key: 1 }), {
      scope: 'race-result',
      key: 1
    });

    expect(rows).toEqual([]);
    expect(usageLines(log)).toEqual([
      expect.objectContaining({ outcome: 'ok', requests: 1, retries: 0, rateLimited: 0 })
    ]);
  });

  it('warns with a null retryAfter when a 429 has no Retry-After header', async () => {
    const { openf1Fetch } = setup(json({ detail: 'slow' }, { status: 429 }), json(position));

    await measureOpenF1Usage(() => openf1Fetch('position', { session_key: 1 }), {
      scope: 'timeline',
      key: 7
    });

    expect(rateLimitWarnings(warn)).toEqual([
      { scope: 'timeline', key: 7, endpoint: 'position', attempt: 1, retryAfter: null }
    ]);
  });

  it('counts every try the process sends, inside a fill or not', async () => {
    const { openf1Fetch } = setup(rateLimited('1'), json(position), json(position));
    const before = openF1RequestCount();

    await measureOpenF1Usage(() => openf1Fetch('position', { session_key: 1 }), {
      scope: 'timeline',
      key: 1
    });
    expect(openF1RequestCount()).toBe(before + 2);

    await openf1Fetch('position', { session_key: 2 });
    expect(openF1RequestCount()).toBe(before + 3);
  });

  it('doesn’t count an empty-list call, which sends nothing', async () => {
    const { openf1Fetch, fetchMock } = setup();
    const before = openF1RequestCount();

    await expect(openf1Fetch('position', { driver_number: [] })).resolves.toEqual([]);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(openF1RequestCount()).toBe(before);
  });
});
