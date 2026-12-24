import 'server-only';
import { notFound, redirect } from 'next/navigation';
import { ROUTES } from '~/constants';
import { hasSession, QualifyingKind, qualifyingRace, SessionKind } from '~/lib/season';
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
 * The race whose weekend a session's page is for: a session that hasn't been run, or isn't part
 * of the weekend, goes to the race page instead
 */
export const sessionRaceFrom = async (params: RaceParams, kind: SessionKind) => {
  const race = await raceFrom(params);
  if (!race) notFound();
  if (!hasSession(race, kind)) redirect(ROUTES.race(race.year, (await params).slug));
  return race;
};

/*
 * The finished qualifying or sprint qualifying of the race the URL names, as a race of its own, or
 * null (no such session, or not replayable yet)
 */
export const replayableQualifying = async (params: RaceParams, kind: QualifyingKind) => {
  const race = await raceFrom(params);
  const session = race ? qualifyingRace(race, kind) : null;
  return session?.status === 'finished' && session.slug ? { ...session, slug: session.slug } : null;
};
