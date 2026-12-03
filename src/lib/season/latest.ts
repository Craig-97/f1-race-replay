import { Race } from './types';

const latestFinished = (races: Race[]) =>
  races.reduce<Race | undefined>(
    (latest, race) =>
      race.status === 'finished' && (!latest || race.endsAt > latest.endsAt) ? race : latest,
    undefined
  );

/*
 * The finished race with the greatest end time in the current season, or in the previous one
 * when the current season has none finished yet
 */
export const pickLatestRace = ({ current, previous }: { current: Race[]; previous: Race[] }) =>
  latestFinished(current) ?? latestFinished(previous);
