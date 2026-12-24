// @vitest-environment node
import { SessionResult } from '~/lib/openf1';
import { buildQualifying } from './buildQualifying';

const result = (
  driverNumber: number,
  { position = driverNumber, times }: { position?: number | null; times: (number | null)[] | null }
): SessionResult => ({
  sessionKey: 1,
  position,
  driverNumber,
  laps: 10,
  points: 0,
  dnf: false,
  dns: false,
  dsq: false,
  duration: null,
  qualifyingTimes: times,
  gapToLeader: null
});

/* A full session: `cars` cars, each 0.1 s slower than the one ahead, quicker each part */
const session = (cars: number) => {
  const inQ2 = 10 + (cars - 10) / 2;
  return Array.from({ length: cars }, (_, index) => {
    const place = index + 1;
    const time = (part: number) => 90 - part + index / 10;
    return result(place, {
      times: [time(0), place <= inQ2 ? time(1) : null, place <= 10 ? time(2) : null]
    });
  });
};

const build = (results: SessionResult[], { year = 2025 } = {}) =>
  buildQualifying({ results, drivers: [], year });

describe('buildQualifying', () => {
  it.each([
    { cars: 20, out: 5, year: 2025 },
    { cars: 22, out: 6, year: 2026 }
  ])('puts $out of $cars cars out in Q1, and as many in Q2', ({ cars, out, year }) => {
    const exits = build(session(cars), { year }).map(row => row.exit);

    expect(exits.filter(exit => exit === null)).toHaveLength(10);
    expect(exits.filter(exit => exit === 'Q2')).toHaveLength(out);
    expect(exits.filter(exit => exit === 'Q1')).toHaveLength(out);
  });

  it("measures each gap to the pole time, and marks each part's best", () => {
    const rows = build(session(20));

    expect(rows[0]).toMatchObject({ gap: null, fastest: [true, true, true] });
    expect(rows[1]).toMatchObject({ gap: 0.1, fastest: [false, false, false] });
    // Out in Q2, whose times are 1 s slower than Q3's
    expect(rows[10]).toMatchObject({ exit: 'Q2', gap: 2 });
  });

  it('puts a driver who reached Q2 but set no time in it out in Q2', () => {
    const results = session(20).map(row =>
      row.position === 15 ? { ...row, qualifyingTimes: [91.4, null, null] } : row
    );

    expect(build(results)[14]).toMatchObject({ exit: 'Q2', gap: 3.4 });
  });

  it('lists a driver with no place and no time last', () => {
    const rows = build([result(5, { position: null, times: null }), ...session(20)]);

    expect(rows.at(-1)).toMatchObject({
      position: null,
      driverNumber: 5,
      times: [null, null, null],
      gap: null,
      exit: 'unplaced'
    });
  });

  // Australia 2026: 20 of 22 cars in the results
  it('keeps the cut-offs of a full field when cars are missing', () => {
    const rows = build(session(22).slice(0, 20), { year: 2026 });
    expect(rows.filter(row => row.exit === 'Q2')).toHaveLength(6);
    expect(rows.filter(row => row.exit === 'Q1')).toHaveLength(4);
  });

  it('lists a disqualified driver apart, with their times', () => {
    const results = session(20).map(row =>
      row.driverNumber === 3 ? { ...row, position: null } : row
    );
    expect(build(results).at(-1)).toMatchObject({ driverNumber: 3, exit: 'unplaced', gap: 0.2 });
  });

  // Singapore 2025: both Williams lost their Q2 places, so P14 and P15 had gone out in Q1
  it('counts the disqualified among those who reached a part', () => {
    const results = session(20).map(row => {
      if (row.driverNumber === 12) return { ...row, position: null };
      return row.driverNumber > 12 ? { ...row, position: row.driverNumber - 1 } : row;
    });
    expect(build(results).find(row => row.driverNumber === 16)).toMatchObject({
      position: 15,
      exit: 'Q1'
    });
  });

  // Miami 2026: Hadjar was disqualified from Q3, so P10 had gone out in Q2
  it('does not put the driver behind a disqualified one in Q3', () => {
    const results = session(20).map(row => {
      if (row.driverNumber === 5) return { ...row, position: null };
      return row.driverNumber > 5 ? { ...row, position: row.driverNumber - 1 } : row;
    });
    expect(build(results).find(row => row.driverNumber === 11)).toMatchObject({
      position: 10,
      exit: 'Q2'
    });
  });

  it('has a negative gap for a time quicker than pole, set before the rain', () => {
    const [pole, ...rest] = session(20);
    const wet = { ...pole, qualifyingTimes: [90, 89, 95] };
    expect(build([wet, ...rest])[10].gap).toBe(-5);
  });
});
