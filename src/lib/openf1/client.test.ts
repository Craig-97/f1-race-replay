// @vitest-environment node
import { createOpenF1Fetch, OpenF1Error } from './client';
import position from './fixtures/position.json';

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
    expect(sleep).toHaveBeenCalledWith(2000);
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

  it('throws an OpenF1Error when rows do not match the schema', async () => {
    const { openf1Fetch } = setup(json([{ date: 'yesterday', driver_number: 1, position: 1 }]));

    await expect(openf1Fetch('position', { session_key: 9839 })).rejects.toThrow(
      /Unexpected OpenF1 position data: 0\.date/
    );
  });
});
