import { queryOptions } from '@tanstack/react-query';
import { ROUTES } from '~/constants';
import { LapTelemetry } from './types';

/*
 * The browser's side of the telemetry route handler. Kept out of the `~/lib/season` barrel, which
 * the server imports, as the replay's query is.
 */

interface Options {
  sessionKey: number;
  driverNumber: number;
}

/* A driver's quickest lap; null when they have none (404) */
const fetchTelemetry = async ({ sessionKey, driverNumber }: Options) => {
  const response = await fetch(ROUTES.telemetry(sessionKey, driverNumber));
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Telemetry request failed: ${response.status}`);
  return (await response.json()) as LapTelemetry;
};

/* A finished race's laps don't change, so one that loaded never goes stale */
export const telemetryQuery = ({ sessionKey, driverNumber }: Options) =>
  queryOptions({
    queryKey: ['telemetry', sessionKey, driverNumber],
    queryFn: () => fetchTelemetry({ sessionKey, driverNumber }),
    staleTime: Infinity,
    retry: 1
  });
