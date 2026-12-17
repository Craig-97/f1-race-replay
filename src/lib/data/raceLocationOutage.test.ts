// @vitest-environment node

/*
 * A total location outage through the real client and the app's throttle: every location request
 * fails. The number of requests a build sends must stay small, and nothing may be sent once the
 * build has given up.
 */

// The app's throttle, held on globalThis: put back after each test, which replace it
const holder = globalThis as { openf1Schedule?: unknown };
const appSchedule = holder.openf1Schedule;

const DRIVERS = Array.from({ length: 22 }, (_, index) => index + 1);
const MINUTE = 60_000;

const fails = (status: number) =>
  vi.fn<typeof fetch>(async () => new Response(JSON.stringify({ detail: 'busy' }), { status }));

/*
 * Fills a timeline's location under one measured fill. Resolves with how it ended and how many
 * requests had been sent by then, once it has settled.
 */
const fillLocation = async (fetchMock: ReturnType<typeof fails>) => {
  // A fresh client and throttle: the app's is held on globalThis across tests
  delete holder.openf1Schedule;
  vi.resetModules();
  vi.stubGlobal('fetch', fetchMock);
  const { measureOpenF1Usage } = await import('~/lib/openf1');
  const { getRaceLocation } = await import('./raceLocation');
  const outcome = measureOpenF1Usage(
    () => getRaceLocation({ sessionKey: 9839, driverNumbers: DRIVERS, from: 0, to: 1 }),
    { scope: 'timeline', key: 9839 }
  ).then(
    () => ({ ended: 'built', sent: fetchMock.mock.calls.length }),
    () => ({ ended: 'failed', sent: fetchMock.mock.calls.length })
  );
  // Long enough for every retry wait and the 30-a-minute limit to play out
  await vi.advanceTimersByTimeAsync(5 * MINUTE);
  return outcome;
};

describe('a total location outage (22 cars, five batches)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    if (appSchedule === undefined) delete holder.openf1Schedule;
    else holder.openf1Schedule = appSchedule;
  });

  // Before SV-08 both sent 128: each batch tried twice and then each car alone, 4 tries apiece
  it.each([
    // At most five batches and the fill's 12 retries; nothing is split (13 today: the first batch
    // to use its four tries ends the fill)
    [503, 17],
    // Retries, then one batch's five cars alone until the first of them fails (14 today)
    [422, 20],
    // A 429 spends no fill retries, but each batch stops after its own four tries (16 today)
    [429, 20]
  ])('sends at most a handful of requests when every one answers %i', async (status, most) => {
    const fetchMock = fails(status);

    const { ended, sent } = await fillLocation(fetchMock);

    expect(ended).toBe('failed');
    expect(sent).toBeLessThanOrEqual(most);
    // Nothing more once the fill has given up
    await vi.advanceTimersByTimeAsync(30 * MINUTE);
    expect(fetchMock).toHaveBeenCalledTimes(sent);
  });

  /* How many drivers each location request sent asked for */
  const driversPerRequest = (fetchMock: ReturnType<typeof fails>) =>
    fetchMock.mock.calls.map(
      ([url]) => new URL(String(url)).searchParams.getAll('driver_number').length
    );

  it('splits a batch into single drivers through the real client only on a 422', async () => {
    const refused = fails(422);
    await fillLocation(refused);
    expect(driversPerRequest(refused)).toContain(1);

    const down = fails(503);
    await fillLocation(down);
    expect(driversPerRequest(down)).not.toContain(1);
  });
});
