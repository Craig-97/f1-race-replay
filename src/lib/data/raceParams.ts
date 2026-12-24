import 'server-only';
import { notFound, redirect } from 'next/navigation';
import { ROUTES } from '~/constants';
import { SessionKind } from '~/lib/season';
import { getRaceResult } from './raceResult';
import { resultOptions } from './resultOptions';
import { getRace, getSeasonYears } from './season';

/* What the pages under /races share to turn their URL into data */

type RaceParams = Promise<{ year: string; slug: string }>;

/* The season the URL names, if it's one we show */
export const seasonFrom = async (params: Promise<{ year: string }>) => {
  const [{ year }, years] = await Promise.all([params, getSeasonYears()]);
  return years.find(candidate => String(candidate) === year);
};

/* The race the URL names, or null (unknown year or slug, or a cancelled race) */
export const raceFrom = async (params: RaceParams) => {
  const { year, slug } = await params;
  return /^\d{4}$/.test(year) ? getRace(Number(year), slug) : null;
};

/* The official result, for finished races only (the others have none to show) */
export const resultFrom = async (params: RaceParams) => {
  const race = await raceFrom(params);
  if (!race) notFound();
  return race.status === 'finished' ? getRaceResult(resultOptions(race)) : null;
};

/* The finished race a results tab is for: an unfinished one goes to its race page instead */
export const finishedRaceFrom = async (params: RaceParams) => {
  const race = await raceFrom(params);
  if (!race) notFound();
  if (race.status !== 'finished') redirect(ROUTES.race(race.year, (await params).slug));
  return race;
};

/*
 * The race and the session of its weekend a page is for: one that hasn't been run, or isn't part
 * of the weekend, goes to the race page instead
 */
export const sessionFrom = async (params: RaceParams, kind: SessionKind) => {
  const race = await raceFrom(params);
  if (!race) notFound();
  const session = race.sessions.find(own => own.kind === kind);
  if (session?.status !== 'finished') redirect(ROUTES.race(race.year, (await params).slug));
  return { race, session };
};
