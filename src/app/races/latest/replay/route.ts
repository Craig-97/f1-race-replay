import { getLatestRace } from '~/lib/data';

/*
 * A link that never goes stale: 307 to the latest race's replay. Uses only cached data, so it is
 * prerendered and moves to a new race when `getLatestRace` refreshes (hourly).
 */
export const GET = async () => {
  const latest = await getLatestRace();
  if (!latest?.slug) return new Response(null, { status: 404 });
  return new Response(null, {
    status: 307,
    headers: { Location: `/races/${latest.year}/${latest.slug}/replay` }
  });
};
