// @vitest-environment node
import { getRaceResult } from './raceResult';

vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));

const BASE = 'https://api.openf1.org/v1/';

const BODIES: Record<string, unknown> = {
  session_result: [
    {
      session_key: 9839,
      meeting_key: 1276,
      driver_number: 4,
      position: 1,
      number_of_laps: 58,
      points: 25,
      dnf: false,
      dns: false,
      dsq: false,
      duration: 5000,
      gap_to_leader: 0
    }
  ],
  drivers: []
};

describe('getRaceResult', () => {
  let log: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', (url: string) => {
      const endpoint = url.replace(BASE, '').split('?')[0];
      return Promise.resolve(new Response(JSON.stringify(BODIES[endpoint])));
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    log.mockRestore();
  });

  it('logs the OpenF1 usage of a refill as its own race-result line', async () => {
    await getRaceResult(9839);

    const lines = (log.mock.calls as unknown[][])
      .filter(([label]) => label === 'OpenF1 usage')
      .map(([, line]) => JSON.parse(line as string));
    expect(lines).toEqual([
      expect.objectContaining({ scope: 'race-result', key: 9839, outcome: 'ok', requests: 2 })
    ]);
  });
});
