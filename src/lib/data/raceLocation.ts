import 'server-only';
import { getLocation, LocationSample } from '~/lib/openf1';

// Drivers per location request: ~2.5 MB each, and far fewer requests against OpenF1's
// 30-a-minute limit than one per driver
const DRIVERS_PER_REQUEST = 5;
// A batch that still fails after this many tries (each with the client's own retries) is asked
// for one driver at a time: OpenF1 can refuse large requests (422) while it's busy
const BATCH_ATTEMPTS = 2;

const chunk = <T>(items: T[], size: number) =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, index) =>
    items.slice(index * size, (index + 1) * size)
  );

/*
 * Every listed driver's location samples between `from` and `to` (epoch ms), a few drivers per
 * request. A batch that fails twice is split into single-driver requests.
 */
export const getRaceLocation = async ({
  sessionKey,
  driverNumbers,
  from,
  to
}: {
  sessionKey: number;
  driverNumbers: number[];
  from: number;
  to: number;
}): Promise<LocationSample[]> => {
  const time = { gte: new Date(from), lte: new Date(to) };
  const fetchBatch = async (batch: number[]) => {
    for (let attempt = 1; ; attempt++) {
      try {
        return await getLocation({ sessionKey, driverNumber: batch, time });
      } catch (error) {
        if (batch.length === 1) throw error;
        if (attempt >= BATCH_ATTEMPTS) break;
      }
    }
    const singles = await Promise.all(
      batch.map(driverNumber => getLocation({ sessionKey, driverNumber, time }))
    );
    return singles.flat();
  };
  const batches = await Promise.all(chunk(driverNumbers, DRIVERS_PER_REQUEST).map(fetchBatch));
  return batches.flat();
};
