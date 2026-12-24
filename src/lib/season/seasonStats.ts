import { ChartSeries } from '~/lib/charts';
import { secondInTeam } from './teammates';
import { SeasonResult, SeasonStats } from './types';

/* Both championships' points as chart lines, from 0 before the first round */
export const championshipSeries = ({
  drivers,
  teams
}: SeasonStats): Record<'drivers' | 'teams', ChartSeries[]> => {
  const dashed = secondInTeam(drivers.map(({ code, team }) => ({ id: code, team })));
  return {
    drivers: drivers.map(driver => ({
      id: driver.code,
      label: driver.code,
      name: driver.name,
      colour: driver.teamColour,
      dashed: dashed.has(driver.code),
      values: [0, ...driver.pointsByRound]
    })),
    teams: teams.map(({ team, teamColour, pointsByRound }) => ({
      id: team,
      // "Red Bull Racing" and "Haas F1 Team" don't fit at a line's end
      label: team.replace(/ (Racing|F1 Team)$/, ''),
      name: team,
      colour: teamColour,
      dashed: false,
      values: [0, ...pointsByRound]
    }))
  };
};

/* The best place a driver finished a Grand Prix in, and how often; null without a finish */
export const bestFinish = (results: (SeasonResult | null)[]) => {
  const places = results.flatMap(result =>
    result?.status === 'finished' && result.position !== null ? [result.position] : []
  );
  if (places.length === 0) return null;
  const place = Math.min(...places);
  return { place, times: places.filter(own => own === place).length };
};

/* A driver by the code in the URL, in any case */
export const driverByCode = ({ drivers }: SeasonStats, code: string) =>
  drivers.find(driver => driver.code === code.toUpperCase());
