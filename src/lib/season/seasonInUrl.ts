import { FIRST_SEASON } from './constants';

interface RaceUrlParams {
  year?: string;
  slug?: string;
}

/*
 * The season a page under /races/[year]/[slug] belongs to, from its URL alone: a 4-digit year
 * from the first season on. Undefined on the season page itself (no slug) or for any other year.
 * A not-found page uses it to link back without loading the seasons we show.
 */
export const seasonInUrl = ({ year, slug }: RaceUrlParams) => {
  if (slug === undefined || year === undefined || !/^\d{4}$/.test(year)) return undefined;
  const season = Number(year);
  return season >= FIRST_SEASON ? season : undefined;
};
