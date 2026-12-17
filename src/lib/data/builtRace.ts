import 'server-only';
import { cacheLife } from 'next/cache';
import { Race } from '~/lib/season';
import { getLatestRace } from './season';

/*
 * The race whose pages the build renders ahead: the latest race when this entry was filled, which
 * at build is the one the race pages' `generateStaticParams` lists. Its own lifetime outlasts the
 * hourly latest race inside (an explicit outer `cacheLife` wins), so the race pages that read it
 * aren't hourly. Kept in memory, not the remote cache: a new server instance refills it with the
 * then latest race.
 */
export const getBuiltRace = async (): Promise<Race | null> => {
  'use cache';
  cacheLife('max');
  return getLatestRace();
};
