/*
 * Round numbers for a year's races sorted by start time: 1, 2, 3… counting only races that
 * weren't cancelled. Cancelled races get null.
 */
export const assignRounds = (races: { isCancelled: boolean }[]) => {
  let round = 0;
  return races.map(race => (race.isCancelled ? null : ++round));
};
