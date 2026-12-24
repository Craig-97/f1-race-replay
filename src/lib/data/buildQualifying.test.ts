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

const build = (results: SessionResult[]) => buildQualifying({ results, drivers: [] });

describe('buildQualifying', () => {
  it.each([
    { cars: 20, out: 5 },
    { cars: 22, out: 6 }
  ])('puts $out of $cars cars out in Q1, and as many in Q2', ({ cars, out }) => {
    const exits = build(session(cars)).map(row => row.exit);

    expect(exits.filter(exit => exit === null)).toHaveLength(10);
    expect(exits.filter(exit => exit === 'Q2')).toHaveLength(out);
    expect(exits.filter(exit => exit === 'Q1')).toHaveLength(out);
  });

  it("measures each gap in the driver's last part, and marks each part's best", () => {
    const rows = build(session(20));

    expect(rows[0]).toMatchObject({ gap: null, fastest: [true, true, true] });
    expect(rows[1]).toMatchObject({ gap: 0.1, fastest: [false, false, false] });
    // Out in Q2, 1.0 s off its best
    expect(rows[10]).toMatchObject({ exit: 'Q2', gap: 1 });
  });

  it('puts a driver who reached Q2 but set no time in it out in Q2', () => {
    const results = session(20).map(row =>
      row.position === 15 ? { ...row, qualifyingTimes: [91.4, null, null] } : row
    );

    expect(build(results)[14]).toMatchObject({ exit: 'Q2', gap: 1.4 });
  });

  it('lists a driver with no place and no time last', () => {
    const rows = build([result(5, { position: null, times: null }), ...session(20)]);

    expect(rows.at(-1)).toMatchObject({
      position: null,
      driverNumber: 5,
      times: [null, null, null],
      gap: null,
      exit: 'Q1'
    });
  });
});
