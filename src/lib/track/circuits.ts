import { CircuitOutline } from './types';
import circuits from '~/data/circuits.json';

// JSON imports type tuples as plain arrays; the generator writes CircuitOutline values
const outlines = circuits as unknown as Partial<Record<string, CircuitOutline>>;

/*
 * The outline of a circuit (by OpenF1 `circuit_key`), or undefined for a circuit not in
 * src/data/circuits.json yet: a new venue shows no outline until `npm run data:circuits` runs
 */
export const getCircuitOutline = (circuitKey: number) => outlines[circuitKey];
