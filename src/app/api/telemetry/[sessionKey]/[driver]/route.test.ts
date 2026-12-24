// @vitest-environment node
import { connection } from 'next/server';
import { getTelemetry } from '~/lib/data';
import { GET } from './route';

vi.mock('next/server', () => ({ connection: vi.fn() }));
vi.mock('~/lib/data', () => ({ getLatestRace: vi.fn(), getTelemetry: vi.fn() }));

const get = (sessionKey: string, driver: string) =>
  GET(new Request('http://localhost'), { params: Promise.resolve({ sessionKey, driver }) });

beforeEach(() => {
  vi.clearAllMocks();
});

describe('GET /api/telemetry/[sessionKey]/[driver]', () => {
  it('sends the lap', async () => {
    vi.mocked(getTelemetry).mockResolvedValue({ ok: true, telemetry: { lapNumber: 9 } as never });
    const response = await get('9839', '1');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ lapNumber: 9 });
    expect(getTelemetry).toHaveBeenCalledWith({ sessionKey: 9839, driverNumber: 1 });
  });

  it.each([
    ['09839', '1'],
    ['9839', '0'],
    ['9839', '01'],
    ['9839', '100'],
    ['abc', '1']
  ])('is 404 for %s/%s, without looking', async (sessionKey, driver) => {
    expect((await get(sessionKey, driver)).status).toBe(404);
    expect(getTelemetry).not.toHaveBeenCalled();
  });

  it('keeps no failure', async () => {
    vi.mocked(getTelemetry).mockResolvedValue({ ok: false, reason: 'not-found' });
    expect((await get('9839', '1')).status).toBe(404);
    expect(connection).not.toHaveBeenCalled();
    vi.mocked(getTelemetry).mockResolvedValue({ ok: false, reason: 'failed' });
    expect((await get('9839', '1')).status).toBe(503);
    expect(connection).toHaveBeenCalledOnce();
  });
});
