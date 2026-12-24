import { connection } from 'next/server';
import { getLatestRace, getTelemetry } from '~/lib/data';

// As OpenF1 writes them: a padded one would store the same lap under another URL
const SESSION_KEY = /^[1-9]\d{0,6}$/;
const DRIVER_NUMBER = /^[1-9]\d?$/;

/*
 * Cache Components needs one URL to prerender. Not a real driver's, which would cost the build
 * OpenF1 requests: number 0 is a 404
 */
export const generateStaticParams = async () => {
  const latest = await getLatestRace();
  return [{ sessionKey: String(latest?.sessionKey ?? 0), driver: '0' }];
};

/*
 * A driver's quickest race lap (`LapTelemetry`), loaded when Compare shows it: 404 when there is
 * none, 503 when OpenF1 failed (never stored). Kept as long as the data layer keeps it.
 */
export const GET = async (
  _request: Request,
  { params }: RouteContext<'/api/telemetry/[sessionKey]/[driver]'>
) => {
  const { sessionKey, driver } = await params;
  const result =
    SESSION_KEY.test(sessionKey) && DRIVER_NUMBER.test(driver)
      ? await getTelemetry({ sessionKey: Number(sessionKey), driverNumber: Number(driver) })
      : ({ ok: false, reason: 'not-found' } as const);
  if (result.ok) return Response.json(result.telemetry);
  // As the replay route does: a failure mustn't be kept as this URL's response
  if (result.reason === 'failed') await connection();
  return Response.json(
    { reason: result.reason },
    { status: result.reason === 'failed' ? 503 : 404 }
  );
};
