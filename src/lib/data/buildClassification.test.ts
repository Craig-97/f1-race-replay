// @vitest-environment node
import { z } from 'zod';
import drivers from '~/lib/openf1/fixtures/drivers.json';
import sessionResult from '~/lib/openf1/fixtures/session_result.json';
import { ENDPOINT_SCHEMAS } from '~/lib/openf1/schemas';
import { buildClassification } from './buildClassification';

const results = z.array(ENDPOINT_SCHEMAS.session_result).parse(sessionResult);
const driverRows = z.array(ENDPOINT_SCHEMAS.drivers).parse(drivers);

describe('buildClassification', () => {
  const rows = buildClassification({
    // Shuffled, with a DSQ added, to check the order
    results: [results[3], { ...results[2], position: null, dsq: true }, results[1], results[0]],
    drivers: driverRows,
    grid: [
      { sessionKey: 9835, driverNumber: 1, position: 1 },
      { sessionKey: 9835, driverNumber: 81, position: 5 },
      { sessionKey: 9835, driverNumber: 63, position: null }
    ]
  });

  it('orders by position with unclassified cars last', () => {
    expect(rows.map(row => [row.position, row.driverNumber])).toEqual([
      [1, 1],
      [2, 81],
      [null, 63],
      [null, 6]
    ]);
  });

  it('gives the winner the race time and the others their gap', () => {
    expect(rows[0]).toMatchObject({
      code: 'VER',
      name: 'Max Verstappen',
      surname: 'Verstappen',
      team: 'Red Bull Racing',
      teamColour: '#4781D7',
      laps: 58,
      points: 25,
      status: 'finished',
      duration: 5167.469,
      gapToLeader: null
    });
    expect(rows[1]).toMatchObject({ duration: null, gapToLeader: 12.594 });
  });

  it('gives each car its grid place, or null when it has none', () => {
    expect(rows.map(row => row.grid)).toEqual([1, 5, null, null]);
  });

  it('labels DNF and DSQ rows and drops their gap', () => {
    expect(rows[2]).toMatchObject({ status: 'dnf', gapToLeader: null });
    expect(rows[3]).toMatchObject({ status: 'dsq', gapToLeader: null });
  });

  it('keeps a row whose driver is missing, with a fallback colour', () => {
    expect(rows[3]).toMatchObject({
      code: '6',
      name: 'Car 6',
      surname: 'Car 6',
      teamColour: '#8A8A93'
    });
  });

  it('falls back to the last word of the name when OpenF1 has no last name', () => {
    const [row] = buildClassification({
      results: [results[0]],
      drivers: [{ ...driverRows[0], lastName: null }],
      grid: []
    });
    expect(row).toMatchObject({ name: 'Max Verstappen', surname: 'Verstappen' });
  });
});
