// @vitest-environment node
import { createOpenF1Fetch } from './client';
import { OpenF1Error } from './error';
import intervals from './fixtures/intervals.json';
import laps from './fixtures/laps.json';
import location from './fixtures/location.json';
import pit from './fixtures/pit.json';
import position from './fixtures/position.json';
import raceControl from './fixtures/race_control.json';
import weather from './fixtures/weather.json';

const json = (body: unknown, init: ResponseInit = {}) =>
  new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' }, ...init });

/* A client whose fetch answers with `responses` in turn and whose sleeps resolve at once */
const setup = (...responses: Response[]) => {
  const fetchMock = vi.fn<typeof fetch>();
  responses.forEach(response => fetchMock.mockResolvedValueOnce(response));
  const sleep = vi.fn((_ms: number) => Promise.resolve());
  const openf1Fetch = createOpenF1Fetch({ fetch: fetchMock, sleep, minGap: 0 });
  return { openf1Fetch, fetchMock, sleep };
};

describe('openf1Fetch', () => {
  it('requests the endpoint with the query and returns parsed rows', async () => {
    const { openf1Fetch, fetchMock } = setup(json(position));

    const rows = await openf1Fetch('position', { session_key: 9839, position: { lte: 3 } });

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://api.openf1.org/v1/position?session_key=9839&position%3C=3'
    );
    expect(rows[0]).toEqual({
      time: Date.parse('2025-12-07T12:05:19.767Z'),
      driverNumber: 1,
      position: 1
    });
  });

  it('retries a 429, waiting for Retry-After', async () => {
    const { openf1Fetch, fetchMock, sleep } = setup(
      json({ detail: 'Too many requests' }, { status: 429, headers: { 'retry-after': '2' } }),
      json(position)
    );

    await expect(openf1Fetch('position', { session_key: 9839 })).resolves.toHaveLength(3);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(sleep.mock.calls.map(([ms]) => ms)).toEqual([2000]);
  });

  it('backs off 1 s, 2 s, 4 s on server errors, then gives up', async () => {
    const { openf1Fetch, fetchMock, sleep } = setup(
      json({}, { status: 503 }),
      json({}, { status: 502 }),
      json({}, { status: 500 }),
      json({}, { status: 500 })
    );

    const error = await openf1Fetch('position', { session_key: 9839 }).catch(e => e);

    expect(error).toBeInstanceOf(OpenF1Error);
    expect(error.status).toBe(500);
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(sleep.mock.calls.map(([ms]) => ms)).toEqual([1000, 2000, 4000]);
  });

  it('retries network failures', async () => {
    const { openf1Fetch, fetchMock } = setup();
    fetchMock.mockRejectedValueOnce(new TypeError('fetch failed')).mockResolvedValueOnce(json([]));

    await expect(openf1Fetch('pit', { session_key: 9839 })).resolves.toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('retries a 422, which OpenF1 sends for large requests while busy', async () => {
    const { openf1Fetch, fetchMock } = setup();
    fetchMock
      .mockResolvedValueOnce(json({ detail: 'Unprocessable' }, { status: 422 }))
      .mockResolvedValueOnce(json([]));

    await expect(openf1Fetch('pit', { session_key: 9839 })).resolves.toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('does not retry other client errors', async () => {
    const { openf1Fetch, fetchMock } = setup(json({ detail: 'Bad request' }, { status: 400 }));

    await expect(openf1Fetch('pit', { session_key: 9839 })).rejects.toMatchObject({ status: 400 });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('treats OpenF1\'s "No results found." 404 as no rows', async () => {
    const { openf1Fetch } = setup(json({ detail: 'No results found.' }, { status: 404 }));

    await expect(openf1Fetch('pit', { session_key: 7787 })).resolves.toEqual([]);
  });

  it('skips the request when a list filter is empty', async () => {
    const { openf1Fetch, fetchMock } = setup();

    await expect(openf1Fetch('drivers', { session_key: [] })).resolves.toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('throws an OpenF1Error when a strict endpoint has one bad row', async () => {
    const { openf1Fetch } = setup(json([...laps, { ...laps[0], lap_number: 'one' }]));

    const error = await openf1Fetch('laps', { session_key: 9839 }).catch(e => e);

    expect(error).toBeInstanceOf(OpenF1Error);
    expect(error.message).toMatch(/Unexpected OpenF1 laps data: \d+\.lap_number/);
  });

  it.each(['drivers', 'session_result'] as const)(
    'keeps %s strict: one bad row fails the response',
    async endpoint => {
      const { openf1Fetch } = setup(json([{ driver_number: 'one' }]));

      await expect(openf1Fetch(endpoint, { session_key: 9839 })).rejects.toThrow(
        new RegExp(`Unexpected OpenF1 ${endpoint} data: 0\\.`)
      );
    }
  );

  /*
   * Feeds that skip a few bad rows: up to 1% of a response (at least one), never all of it.
   * Each has a realistic bad row alongside the bad timestamp every feed can get.
   */
  describe.each([
    { endpoint: 'location', row: location[0], odd: { ...location[0], x: null } },
    { endpoint: 'intervals', row: intervals[1], odd: { ...intervals[1], interval: '+1 PIT' } },
    { endpoint: 'position', row: position[0], odd: { ...position[0], position: null } },
    { endpoint: 'race_control', row: raceControl[0], odd: { ...raceControl[0], message: null } },
    { endpoint: 'pit', row: pit[0], odd: { ...pit[0], lap_number: '7' } }
  ] as const)('$endpoint', ({ endpoint, row, odd }) => {
    const bad = { ...row, date: 'yesterday' };
    const good = (count: number) => Array.from({ length: count }, () => row);
    let warn: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
      warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    });
    afterEach(() => warn.mockRestore());

    it('skips 1 bad row in 100 and keeps the rest, with one warning', async () => {
      const { openf1Fetch } = setup(json([...good(50), odd, ...good(49)]));

      await expect(openf1Fetch(endpoint, { session_key: 9839 })).resolves.toHaveLength(99);
      expect(warn).toHaveBeenCalledOnce();
      expect(warn.mock.calls[0][0]).toMatch(
        new RegExp(`^Skipped 1 of 100 OpenF1 ${endpoint} rows from .+ \\(50: `)
      );
    });

    it('throws when more than 1% of the rows are bad', async () => {
      const { openf1Fetch } = setup(json([...good(98), bad, odd]));

      const error = await openf1Fetch(endpoint, { session_key: 9839 }).catch(e => e);

      expect(error).toBeInstanceOf(OpenF1Error);
      expect(error.message).toMatch(
        new RegExp(
          `^Unexpected OpenF1 ${endpoint} data: 2 of 100 rows bad from \\S+session_key=9839\\S* \\(98: `
        )
      );
      expect(warn).not.toHaveBeenCalled();
    });

    it('allows one bad row in a short response', async () => {
      const { openf1Fetch } = setup(json([row, bad]));

      await expect(openf1Fetch(endpoint, { session_key: 9839 })).resolves.toHaveLength(1);
      expect(warn).toHaveBeenCalledOnce();
    });

    it('throws when every row is bad, however short', async () => {
      const { openf1Fetch } = setup(json([bad]));

      await expect(openf1Fetch(endpoint, { session_key: 9839 })).rejects.toThrow(
        new RegExp(`Unexpected OpenF1 ${endpoint} data: 1 of 1 rows bad`)
      );
    });

    it('does not warn when every row is good', async () => {
      const { openf1Fetch } = setup(json(good(3)));

      await expect(openf1Fetch(endpoint, { session_key: 9839 })).resolves.toHaveLength(3);
      expect(warn).not.toHaveBeenCalled();
    });
  });

  it('allows exactly 1% bad rows and fails at one more', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    onTestFinished(() => warn.mockRestore());
    const bad = { ...location[0], date: 'yesterday' };
    const rows = Array.from({ length: 300 }, () => location[0]);
    const { openf1Fetch } = setup(
      json(rows.toSpliced(0, 3, bad, bad, bad)),
      json(rows.toSpliced(0, 4, bad, bad, bad, bad))
    );

    await expect(openf1Fetch('location', { session_key: 9839 })).resolves.toHaveLength(297);
    expect(warn).toHaveBeenCalledOnce();
    await expect(openf1Fetch('location', { session_key: 9839 })).rejects.toThrow(
      /4 of 300 rows bad/
    );
  });

  it('keeps location rows with a missing or null height, without a warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    onTestFinished(() => warn.mockRestore());
    const { z: _, ...noHeight } = location[0];
    const { openf1Fetch } = setup(json([noHeight, { ...location[0], z: null }, location[0]]));

    const rows = await openf1Fetch('location', { session_key: 9839 });

    expect(rows).toHaveLength(3);
    rows.forEach(row => expect(row).not.toHaveProperty('z'));
    expect(warn).not.toHaveBeenCalled();
  });

  it('still counts a location row with a bad position as bad once the height is gone', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    onTestFinished(() => warn.mockRestore());
    const { z: _, ...noHeight } = location[0];
    const { openf1Fetch } = setup(json([noHeight, noHeight, { ...noHeight, y: 'far' }]));

    await expect(openf1Fetch('location', { session_key: 9839 })).resolves.toHaveLength(2);
    expect(warn).toHaveBeenCalledOnce();
    expect(warn.mock.calls[0][0]).toMatch(/^Skipped 1 of 3 OpenF1 location rows .+ \(2: /);
  });

  it('parses laps whose speed fields are missing or malformed (a strict feed)', async () => {
    const { i1_speed: _, ...noI1 } = laps[0];
    const { openf1Fetch } = setup(json([noI1, { ...laps[1], i2_speed: 'fast', st_speed: null }]));

    const rows = await openf1Fetch('laps', { session_key: 9839 });

    expect(rows).toHaveLength(2);
    rows.forEach(row => expect(row).not.toHaveProperty('speeds'));
  });

  it('still throws when a tolerant feed is not a list', async () => {
    const { openf1Fetch } = setup(json({ samples: location }));

    await expect(openf1Fetch('location', { session_key: 9839 })).rejects.toThrow(
      /Unexpected OpenF1 location data/
    );
  });

  describe('tolerant feed edge cases', () => {
    const bad = { ...location[0], date: 'yesterday' };
    const good = (count: number) => Array.from({ length: count }, () => location[0]);
    let warn: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
      warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    });
    afterEach(() => warn.mockRestore());

    it('returns no rows and no warning for an empty response', async () => {
      const { openf1Fetch } = setup(json([]));

      await expect(openf1Fetch('location', { session_key: 9839 })).resolves.toEqual([]);
      expect(warn).not.toHaveBeenCalled();
    });

    it('throws when both rows of a two-row response are bad', async () => {
      const { openf1Fetch } = setup(json([bad, bad]));

      await expect(openf1Fetch('pit', { session_key: 9839 })).rejects.toThrow(
        /Unexpected OpenF1 pit data: 2 of 2 rows bad/
      );
    });

    it('rounds the allowance down: 2 bad of 199 fails', async () => {
      const { openf1Fetch } = setup(json([...good(197), bad, bad]));

      await expect(openf1Fetch('location', { session_key: 9839 })).rejects.toThrow(
        /2 of 199 rows bad/
      );
    });

    it('skips a row that is not an object', async () => {
      const { openf1Fetch } = setup(json([...good(99), null]));

      await expect(openf1Fetch('location', { session_key: 9839 })).resolves.toHaveLength(99);
      expect(warn).toHaveBeenCalledOnce();
    });

    it('warns in one line naming at most three issues', async () => {
      const { openf1Fetch } = setup(json([...good(496), bad, bad, bad, bad]));

      await expect(openf1Fetch('location', { session_key: 9839 })).resolves.toHaveLength(496);
      expect(warn).toHaveBeenCalledOnce();
      const message = String(warn.mock.calls[0][0]);
      expect(message).not.toContain('\n');
      expect(message).toMatch(/^Skipped 4 of 500 OpenF1 location rows from https:\/\/api\.openf1/);
      expect(message).toContain('496: ');
      expect(message).toContain('498: ');
      expect(message).not.toContain('499: ');
    });

    it('names at most three issues when it throws, and does not retry', async () => {
      const { openf1Fetch, fetchMock } = setup(json([...good(5), bad, bad, bad, bad]));

      const error = await openf1Fetch('location', { session_key: 9839 }).catch(e => e);

      expect(error).toBeInstanceOf(OpenF1Error);
      expect(error.message).toMatch(
        /^Unexpected OpenF1 location data: 4 of 9 rows bad from \S+session_key=9839\S* \(5: /
      );
      expect(error.message).not.toContain('8: ');
      expect(error.cause).toBeDefined();
      expect(fetchMock).toHaveBeenCalledOnce();
    });
  });

  describe('weather', () => {
    const { air_temperature: _, ...noAir } = weather[1];
    let warn: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
      warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    });
    afterEach(() => warn.mockRestore());

    it('skips a reading with a missing or null figure and keeps the rest, with a warning', async () => {
      const { openf1Fetch } = setup(
        json([weather[0], noAir, { ...weather[2], humidity: null }, weather[3]])
      );

      const rows = await openf1Fetch('weather', { session_key: 9636 });

      expect(rows.map(row => row.time)).toEqual([
        Date.parse(weather[0].date),
        Date.parse(weather[3].date)
      ]);
      expect(warn).toHaveBeenCalledOnce();
      expect(warn.mock.calls[0][0]).toMatch(/Skipped 2 of 4 OpenF1 weather rows/);
    });

    it('returns no readings when every one is bad', async () => {
      const { openf1Fetch } = setup(json([noAir, { ...weather[0], wind_speed: 'calm' }]));

      await expect(openf1Fetch('weather', { session_key: 9636 })).resolves.toEqual([]);
    });

    it('still throws when the response is not a list', async () => {
      const { openf1Fetch } = setup(json({ readings: weather }));

      await expect(openf1Fetch('weather', { session_key: 9636 })).rejects.toThrow(
        /Unexpected OpenF1 weather data/
      );
    });

    it('does not warn when every reading is good', async () => {
      const { openf1Fetch } = setup(json(weather));

      await expect(openf1Fetch('weather', { session_key: 9636 })).resolves.toHaveLength(4);
      expect(warn).not.toHaveBeenCalled();
    });
  });
});
