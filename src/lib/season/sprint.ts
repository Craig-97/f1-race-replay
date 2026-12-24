import { Race } from './types';

/*
 * A weekend's sprint as a race of its own, so everything that takes a race (the replay, the result)
 * takes a sprint too; null on a weekend without one
 */
export const sprintRace = (race: Race): Race | null => {
  if (!race.sprint) return null;
  const { winner, ...sprint } = race.sprint;
  // The Grand Prix's winner mustn't stand in for a sprint that has none yet
  return { ...race, ...sprint, name: `${race.name} Sprint`, winner, sprint: null };
};

/* A weekend's races: the Grand Prix, then its sprint if it has one */
export const weekendRaces = (race: Race): Race[] => {
  const sprint = sprintRace(race);
  return sprint ? [race, sprint] : [race];
};
