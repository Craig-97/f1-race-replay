// @vitest-environment node
import { QueryClient } from '@tanstack/react-query';
import { ReplayRequestError, replayTimelineQuery } from './query';
import { REPLAY_VERSION } from './types';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const fetchMock = vi.fn<typeof fetch>();

/* Starts the query and returns its settled outcome, after every retry delay has passed */
const settle = async (client: QueryClient) => {
  const outcome = client.fetchQuery(replayTimelineQuery(42)).then(
    data => ({ data, error: undefined }),
    (error: unknown) => ({ data: undefined, error })
  );
  await vi.advanceTimersByTimeAsync(130_000);
  return outcome;
};

const kindOf = (error: unknown) => (error as ReplayRequestError).kind;

describe('replayTimelineQuery', () => {
  let client: QueryClient;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
    client = new QueryClient();
  });

  afterEach(() => {
    client.clear();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('fetches our route handler and decodes the timeline once', async () => {
    fetchMock.mockImplementation(async () => json(sampleTimeline));

    const { data } = await settle(client);
    const again = await client.fetchQuery(replayTimelineQuery(42));

    expect(fetchMock).toHaveBeenCalledExactlyOnceWith('/api/replays/42');
    expect(data?.progress[1]).toBeInstanceOf(Float32Array);
    expect(again).toBe(data);
  });

  it.each([
    [404, 'not-found'],
    [409, 'not-replayable'],
    [400, 'rejected'],
    [403, 'rejected']
  ])('never retries a %i', async (status, kind) => {
    fetchMock.mockImplementation(async () => json({ error: 'nope' }, status));

    const { error } = await settle(client);

    expect(kindOf(error)).toBe(kind);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([429, 500, 503, 504])(
    'retries a %i 3 times over about 2 minutes, then fails',
    async status => {
      fetchMock.mockResolvedValue(new Response(null, { status }));

      const { error } = await settle(client);

      expect(kindOf(error)).toBe('building');
      expect(fetchMock).toHaveBeenCalledTimes(4);
    }
  );

  it('waits 20, 40 and 60 s between tries and succeeds on a later one', async () => {
    fetchMock
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(new Response(null, { status: 500 }))
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockImplementation(async () => json(sampleTimeline));
    const outcome = client.fetchQuery(replayTimelineQuery(42));

    await vi.advanceTimersByTimeAsync(19_999);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(40_000);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(fetchMock).toHaveBeenCalledTimes(4);

    await expect(outcome).resolves.toMatchObject({ sessionKey: 42 });
  });

  it('retries a dropped connection', async () => {
    fetchMock
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockImplementation(async () => json(sampleTimeline));

    const { data } = await settle(client);

    expect(data?.sessionKey).toBe(42);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['an older', REPLAY_VERSION - 1],
    ['a newer', REPLAY_VERSION + 1]
  ])('fails %s version of the payload without retrying', async (_label, version) => {
    fetchMock.mockImplementation(async () => json({ ...sampleTimeline, version }));

    const { error } = await settle(client);

    expect(kindOf(error)).toBe('version');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('reuses the cached timeline instead of fetching it again', async () => {
    fetchMock.mockImplementation(async () => json(sampleTimeline));
    await settle(client);

    // Kept 10 minutes once unused; never stale while kept
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    await client.prefetchQuery(replayTimelineQuery(42));

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
