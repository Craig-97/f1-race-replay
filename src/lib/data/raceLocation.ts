import 'server-only';
import { getLocation, LocationSample, OpenF1Error } from '~/lib/openf1';

// Drivers per location request: ~2.5 MB each, and far fewer requests against OpenF1's
// 30-a-minute limit than one per driver
const DRIVERS_PER_REQUEST = 5;

// OpenF1 refuses large requests (422) while it's busy, so smaller ones may get through
const isTooLarge = (error: unknown) => error instanceof OpenF1Error && error.status === 422;

const chunk = <T>(items: T[], size: number) =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, index) =>
    items.slice(index * size, (index + 1) * size)
  );

/*
 * Every listed driver's location samples between `from` and `to` (epoch ms), a few drivers per
 * request. A batch still refused as too large (422) after the client's retries is asked for one
 * driver at a time; any other failure fails the lot, and the fill cancels the rest.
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
    try {
      return await getLocation({ sessionKey, driverNumber: batch, time });
    } catch (error) {
      if (batch.length === 1 || !isTooLarge(error)) throw error;
    }
    const singles = await Promise.all(
      batch.map(driverNumber => getLocation({ sessionKey, driverNumber, time }))
    );
    return singles.flat();
  };
  const batches = await Promise.all(chunk(driverNumbers, DRIVERS_PER_REQUEST).map(fetchBatch));
  return batches.flat();
};
