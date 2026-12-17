import { CircuitOutline } from './types';
import circuits from '~/data/circuits.json';

/* One layout of a circuit: its outline, drawn for races from `from` until the next layout */
export interface CircuitLayout extends CircuitOutline {
  /* The first season this layout is drawn for */
  from: number;
}

// JSON imports type tuples as plain arrays; the generator writes CircuitLayout values, oldest first
const layouts = circuits as unknown as Partial<Record<string, CircuitLayout[]>>;

/*
 * The outline of a circuit (by OpenF1 `circuit_key`) as it was raced in `year`: its latest layout
 * from that season or before, or its first layout for an earlier year. Undefined for a circuit
 * not in src/data/circuits.json yet: a new venue shows no outline until `npm run data:circuits`
 * runs.
 */
export const getCircuitOutline = ({
  circuitKey,
  year
}: {
  circuitKey: number;
  year: number;
}): CircuitOutline | undefined => {
  const known = layouts[circuitKey];
  if (!known?.length) return undefined;
  const layout = known.findLast(candidate => candidate.from <= year) ?? known[0];
  const { from: _from, ...outline } = layout;
  return outline;
};
