// @vitest-environment node
import { getLocation, LocationSample, OpenF1Error } from '~/lib/openf1';
import { getRaceLocation } from './raceLocation';

vi.mock('~/lib/openf1', async importOriginal => ({
  ...(await importOriginal<object>()),
  getLocation: vi.fn()
}));

const sample = (driverNumber: number): LocationSample => ({
  time: 0,
  driverNumber,
  x: driverNumber,
  y: 0,
  z: 0
});
const busy = () => new OpenF1Error('OpenF1 responded 422', { status: 422 });
const driversIn = (call: unknown[]) =>
  (call[0] as { driverNumber: number | number[] }).driverNumber;

const allDrivers = [1, 3, 4, 5, 10, 11, 12];
const options = { sessionKey: 11428, driverNumbers: allDrivers, from: 1000, to: 2000 };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getLocation).mockImplementation(async ({ driverNumber }) =>
    [driverNumber].flat().map(sample)
  );
});

describe('getRaceLocation', () => {
  it('asks for five drivers per request, within the window', async () => {
    const samples = await getRaceLocation(options);

    expect(samples.map(s => s.driverNumber)).toEqual(allDrivers);
    expect(vi.mocked(getLocation).mock.calls.map(driversIn)).toEqual([
      [1, 3, 4, 5, 10],
      [11, 12]
    ]);
    expect(getLocation).toHaveBeenCalledWith({
      sessionKey: 11428,
      driverNumber: [11, 12],
      time: { gte: new Date(1000), lte: new Date(2000) }
    });
  });

  /* The first batch fails with `error`; everything else succeeds */
  const firstBatchFails = (error: () => Error) => {
    vi.mocked(getLocation).mockImplementation(async ({ driverNumber }) => {
      if (Array.isArray(driverNumber) && driverNumber[0] === 1) throw error();
      return [driverNumber].flat().map(sample);
    });
  };

  it('splits a batch refused as too large (422) into single-driver requests', async () => {
    firstBatchFails(busy);
    const samples = await getRaceLocation(options);

    expect(samples.map(s => s.driverNumber).toSorted((a, b) => a - b)).toEqual(allDrivers);
    expect(vi.mocked(getLocation).mock.calls.map(driversIn)).toEqual(
      expect.arrayContaining([[11, 12], 1, 3, 4, 5, 10])
    );
    // One try of each batch (the client retries on its own), five singles
    expect(getLocation).toHaveBeenCalledTimes(7);
  });

  it.each([
    ['a server error', () => new OpenF1Error('OpenF1 responded 503', { status: 503 })],
    ['a rate limit', () => new OpenF1Error('OpenF1 responded 429', { status: 429 })],
    ['a network failure', () => new OpenF1Error('OpenF1 request failed')],
    ['a cancelled fill', () => new OpenF1Error('OpenF1 request cancelled')],
    ['bad data', () => new Error('Unexpected OpenF1 location data')]
  ])('fails without splitting on %s', async (_label, error) => {
    firstBatchFails(error);

    await expect(getRaceLocation(options)).rejects.toThrow(error().message);
    expect(vi.mocked(getLocation).mock.calls.map(driversIn)).toEqual([
      [1, 3, 4, 5, 10],
      [11, 12]
    ]);
  });

  it('fails when a single driver’s request fails', async () => {
    vi.mocked(getLocation).mockImplementation(async ({ driverNumber }) => {
      if (Array.isArray(driverNumber) || driverNumber === 4) throw busy();
      return [sample(driverNumber)];
    });

    await expect(getRaceLocation(options)).rejects.toBeInstanceOf(OpenF1Error);
  });
});
