// @vitest-environment node
import { connection } from 'next/server';
import { committedReplayKeys, getLatestRace, getReplayTimeline, ReplayResult } from '~/lib/data';
import { REPLAY_VERSION, ReplayTimeline } from '~/lib/replay';
import { Race } from '~/lib/season';
import { GET, generateStaticParams } from './route';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

vi.mock('next/server', () => ({ connection: vi.fn() }));
vi.mock('~/lib/data', () => ({
  committedReplayKeys: vi.fn(() => [] as number[]),
  getLatestRace: vi.fn(),
  getReplayTimeline: vi.fn()
}));

const get = (sessionKey: string) =>
  GET(new Request(`http://localhost/api/replays/${sessionKey}`), {
    params: Promise.resolve({ sessionKey })
  });

const answer = (result: ReplayResult) => vi.mocked(getReplayTimeline).mockResolvedValue(result);

beforeEach(() => {
  vi.clearAllMocks();
});

describe('GET /api/replays/[sessionKey]', () => {
  it('sends the timeline as built, surnames included', async () => {
    answer({ ok: true, timeline: sampleTimeline, partial: false });
    const response = await get('11428');
    const body: ReplayTimeline = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual(sampleTimeline);
    expect(body.version).toBe(REPLAY_VERSION);
    expect(body.drivers[0].surname).toBe('Surname 1');
    expect(getReplayTimeline).toHaveBeenCalledWith(11428);
  });

  it.each([
    ['not-found', 404],
    ['not-finished', 409],
    ['unavailable', 409],
    ['failed', 503]
  ] as const)('answers %s with %i and a message', async (reason, status) => {
    answer({ ok: false, reason });
    const response = await get('11428');

    expect(response.status).toBe(status);
    expect(await response.json()).toMatchObject({ reason, message: expect.any(String) });
  });

  it('renders only a failure per request, so it is never kept as the response', async () => {
    answer({ ok: false, reason: 'failed' });
    await get('11428');
    expect(connection).toHaveBeenCalledOnce();

    answer({ ok: false, reason: 'unavailable' });
    await get('11428');
    expect(connection).toHaveBeenCalledOnce();
  });

  it.each([
    ...['abc', '', '0', '00', '-1', '+9165', '1.5', '9165.0', '1e4', '0x10', '٩١٦٥'],
    // Padded, oversized or with whitespace
    ...['0009165', '12345678', '10000000', ' 9165', '9165 ', '9165\n']
  ])('is 404 for the key %j, without asking for a timeline', async key => {
    const response = await get(key);

    expect(response.status).toBe(404);
    expect(getReplayTimeline).not.toHaveBeenCalled();
  });

  it('answers a padded key just as an unknown race, with a message', async () => {
    const response = await get('0009165');

    expect(await response.json()).toMatchObject({
      reason: 'not-found',
      message: expect.any(String)
    });
    expect(connection).not.toHaveBeenCalled();
  });

  it.each(['1', '9165', '9999999'])('accepts the key %s', async key => {
    answer({ ok: false, reason: 'not-found' });
    await get(key);

    expect(getReplayTimeline).toHaveBeenCalledWith(Number(key));
  });
});

describe('generateStaticParams', () => {
  it('prerenders the latest race once its timeline has built', async () => {
    vi.mocked(getLatestRace).mockResolvedValueOnce({ sessionKey: 11428 } as Race);
    answer({ ok: true, timeline: {} as ReplayTimeline, partial: false });

    expect(await generateStaticParams()).toEqual([{ sessionKey: '11428' }]);
    expect(getReplayTimeline).toHaveBeenCalledWith(11428);
  });

  it('prerenders every committed replay, and the latest race once', async () => {
    vi.mocked(committedReplayKeys).mockReturnValueOnce([9197, 11428]);
    vi.mocked(getLatestRace).mockResolvedValueOnce({ sessionKey: 11428 } as Race);
    answer({ ok: true, timeline: {} as ReplayTimeline, partial: false });

    expect(await generateStaticParams()).toEqual([{ sessionKey: '9197' }, { sessionKey: '11428' }]);
  });

  it('falls back to a 404 key when the latest race can’t be built, or there is none', async () => {
    vi.mocked(getLatestRace).mockResolvedValueOnce({ sessionKey: 11428 } as Race);
    answer({ ok: false, reason: 'failed' });
    expect(await generateStaticParams()).toEqual([{ sessionKey: '0' }]);

    vi.mocked(getLatestRace).mockResolvedValueOnce({ sessionKey: 11428 } as Race);
    answer({ ok: false, reason: 'unavailable' });
    expect(await generateStaticParams()).toEqual([{ sessionKey: '0' }]);

    vi.mocked(getLatestRace).mockResolvedValueOnce(null);
    expect(await generateStaticParams()).toEqual([{ sessionKey: '0' }]);
  });
});
