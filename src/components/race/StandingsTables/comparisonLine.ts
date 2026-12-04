import { RaceStandings } from '~/lib/season';

/* What the changes compare: "After round 21 · changes since round 20 · includes the sprint" */
export const comparisonLine = ({ round, previousRound, includesSprint }: RaceStandings) => {
  const after = `After round ${round}`;
  // Nothing to compare with: round 1, or no earlier standings
  if (previousRound === null) return after;
  const since = `${after} · changes since round ${previousRound}`;
  return includesSprint ? `${since} · includes the sprint` : since;
};
