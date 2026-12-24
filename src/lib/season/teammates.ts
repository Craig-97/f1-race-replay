/*
 * The drivers whose lines are dashed: a team's later ones in the list, as teammates share a colour.
 * The replay's ring marker goes the same way, by car number, so sort by that first where there is one.
 */
export const secondInTeam = <Id>(drivers: { id: Id; team: string }[]) => {
  const teams = new Set<string>();
  const second = new Set<Id>();
  for (const { id, team } of drivers) {
    if (teams.has(team)) second.add(id);
    teams.add(team);
  }
  return second;
};
