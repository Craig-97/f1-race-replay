import { qualifyingParts } from './parts';
import { recordedInputs } from '~/test/qualifying';

const partsOf = (name: Parameters<typeof recordedInputs>[0]) => {
  const { raceControl, year } = recordedInputs(name);
  return qualifyingParts(raceControl, { sprint: false, year });
};

const MINUTE = 60_000;
const START = Date.parse('2026-05-01T14:00:00Z');
const status = (minutes: number, message: string) => ({
  time: START + minutes * MINUTE,
  category: 'SessionStatus',
  flag: null,
  scope: null,
  lapNumber: null,
  driverNumber: null,
  message
});

describe('qualifyingParts', () => {
  it('has three parts of the usual length, whatever comes after the last flag', () => {
    const parts = partsOf('monaco2024');
    expect(parts.map(({ length }) => length / MINUTE)).toEqual([18, 15, 12]);
    expect(parts.every(({ chequered, runs }) => chequered && runs.length === 1)).toBe(true);
  });

  it('gives Q3 13 minutes from 2026', () => {
    expect(partsOf('british2026').map(({ length }) => length / MINUTE)).toEqual([18, 15, 13]);
  });

  it('carries a part on after a red flag, and ends one that is not resumed', () => {
    const parts = partsOf('saoPaulo2024');
    expect(parts.map(({ runs }) => runs.length)).toEqual([2, 2, 3]);
    expect(parts.map(({ chequered }) => chequered)).toEqual([true, false, true]);
    expect(parts.map(({ length }) => length / MINUTE)).toEqual([18, 15, 12]);
    // Called off with some of its 15 minutes left
    const ran = parts[1].runs.reduce((total, { from, to }) => total + to - from, 0);
    expect(parts[1].length - ran).toBeGreaterThan(40_000);
  });

  it('uses the shorter parts of sprint qualifying, and what a cut part really ran', () => {
    const parts = qualifyingParts(
      [
        status(0, 'SESSION STARTED'),
        status(12, 'SESSION FINISHED'),
        status(20, 'SESSION STARTED'),
        status(26, 'SESSION FINISHED')
      ],
      { sprint: true, year: 2026 }
    );
    expect(parts.map(({ length }) => length / MINUTE)).toEqual([12, 6]);
  });

  it('is empty without a start', () => {
    expect(qualifyingParts([], { sprint: false, year: 2026 })).toEqual([]);
  });
});
