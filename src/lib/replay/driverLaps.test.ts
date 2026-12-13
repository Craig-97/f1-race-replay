// @vitest-environment node
import { DecodedLap, decodeTimeline, DecodedTimeline } from './decode';
import { currentTyreAge, DriverLaps, driverLapsAt, LapCell, LapRow } from './driverLaps';
import { towerAt } from './tower';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

/*
 * The sample race's laps (seconds): car 1 laps at 10, 40, 70, flag at 80; car 2 retires 8 s into
 * lap 2; car 3 pits from 45 s and is on lap 3 at the end; car 4 has no S1 on lap 1 and is
 * disqualified. See `src/test/fixtures/replayTimeline.ts`.
 */
const timeline = decodeTimeline(sampleTimeline);
const DRIVERS = [1, 2, 3, 4];

/* The panel for `driver` at `time`, fed from the tower as the player feeds it */
const panelAt = (
  time: number,
  { driver, decoded = timeline }: { driver: number; decoded?: DecodedTimeline }
) => {
  const tower = towerAt(decoded, time);
  return driverLapsAt(decoded, {
    driver,
    shown: tower.sectorsShown,
    status: tower.rows.find(row => row.driver === driver)!.status,
    started: tower.clock >= 0
  });
};

const cell = (time: number | null, mark: LapCell['mark'] = null): LapCell => ({ time, mark });

const rowsOf = ({ live, laps }: DriverLaps) => (live ? [live, ...laps] : laps);

describe('driverLapsAt', () => {
  it('shows only the starting tyre on the grid: no live lap, no laps', () => {
    expect(panelAt(5, { driver: 3 })).toEqual({
      live: null,
      laps: [],
      stints: [{ compound: 'soft', firstLap: 1, lastLap: null, tyreAgeAtStart: 0 }]
    });
  });

  it('starts the live lap at lights out, with nothing in it yet', () => {
    expect(panelAt(10, { driver: 1 }).live).toEqual({
      lap: 1,
      sectors: [null, null, null],
      time: null,
      pitted: false
    });
  });

  it('shows each live sector once the replay passes its end, and the lap at the line', () => {
    // Car 1's lap 1: S1 ends at 20 s, S2 at 32 s, the lap at 40 s
    expect(panelAt(19.9, { driver: 1 }).live!.sectors).toEqual([null, null, null]);
    expect(panelAt(20, { driver: 1 }).live!.sectors).toEqual([cell(10, 'fastest'), null, null]);
    expect(panelAt(31.9, { driver: 1 }).live!.sectors[1]).toBeNull();
    expect(panelAt(32, { driver: 1 }).live!.sectors).toEqual([
      cell(10, 'fastest'),
      cell(12, 'fastest'),
      null
    ]);
    expect(panelAt(39.9, { driver: 1 })).toMatchObject({ live: { lap: 1, time: null }, laps: [] });

    const atLine = panelAt(40, { driver: 1 });
    expect(atLine.live).toEqual({ lap: 2, sectors: [null, null, null], time: null, pitted: false });
    expect(atLine.laps).toEqual([
      {
        lap: 1,
        sectors: [cell(10, 'fastest'), cell(12, 'fastest'), cell(8, 'fastest')],
        time: cell(30, 'fastest'),
        pitted: false
      }
    ]);
  });

  it('holds back sectors whose end is unknown until the lap completes', () => {
    // Car 4's lap 1 has no S1, so S2 can't be placed; the lap ends at 50 s
    expect(panelAt(49.9, { driver: 4 }).live!.sectors).toEqual([null, null, null]);
    expect(panelAt(50, { driver: 4 }).laps).toEqual([
      {
        lap: 1,
        sectors: [cell(null), cell(15, 'personal'), cell(13, 'personal')],
        time: cell(40, 'personal'),
        pitted: false
      }
    ]);
  });

  it('turns purple to green when someone goes quicker, and back on seeking before it', () => {
    expect(panelAt(47.9, { driver: 1 }).laps[0].sectors[0]).toEqual(cell(10, 'fastest'));
    // Car 2's 6 s S1 on its lap 2, live, goes purple straight away
    expect(panelAt(48, { driver: 2 }).live!.sectors[0]).toEqual(cell(6, 'fastest'));
    expect(panelAt(48, { driver: 2 }).laps[0].sectors[0]).toEqual(cell(10.5));
    expect(panelAt(48, { driver: 1 }).laps[0].sectors[0]).toEqual(cell(10, 'personal'));
    expect(panelAt(47, { driver: 1 }).laps[0].sectors[0]).toEqual(cell(10, 'fastest'));
  });

  it('marks lap times over completed laps, every lap that set a tied time purple', () => {
    expect(panelAt(42, { driver: 2 }).laps[0].time).toEqual(cell(32, 'personal'));
    // Car 1's laps 1 and 2 both took 30 s
    expect(panelAt(70, { driver: 1 }).laps.map(lap => lap.time)).toEqual([
      cell(30, 'fastest'),
      cell(30, 'fastest')
    ]);
  });

  it('tags a pit lap: the live one while in the lane, the completed one for good', () => {
    // Car 3 is in the lane from 45 to 55 s, on its lap 2
    expect(panelAt(50, { driver: 3 }).live).toMatchObject({ lap: 2, pitted: true });
    expect(panelAt(80, { driver: 3 }).laps[0]).toMatchObject({ lap: 2, pitted: true });
    expect(panelAt(80, { driver: 3 }).laps[1]).toMatchObject({ lap: 1, pitted: false });
  });

  it('shows stints begun by the current lap, the one in use open-ended', () => {
    expect(panelAt(30, { driver: 3 }).stints).toEqual([
      { compound: 'soft', firstLap: 1, lastLap: null, tyreAgeAtStart: 0 }
    ]);
    expect(panelAt(50, { driver: 3 }).stints).toEqual([
      { compound: 'soft', firstLap: 1, lastLap: 1, tyreAgeAtStart: 0 },
      { compound: 'hard', firstLap: 2, lastLap: null, tyreAgeAtStart: 3 }
    ]);
  });

  it('closes the live lap and the stint when the driver finishes', () => {
    expect(panelAt(90, { driver: 1 })).toMatchObject({
      live: null,
      laps: [{ lap: 3 }, { lap: 2 }, { lap: 1 }],
      stints: [{ compound: 'medium', firstLap: 1, lastLap: 3 }]
    });
  });

  it('keeps a retired car’s completed laps, never its untimed last lap, and no live lap', () => {
    // Car 2 retires at 50 s, 8 s into lap 2
    expect(panelAt(49, { driver: 2 }).live).toMatchObject({ lap: 2 });
    expect(panelAt(60, { driver: 2 })).toMatchObject({ live: null, laps: [{ lap: 1 }] });
    expect(panelAt(100, { driver: 2 }).laps).toHaveLength(1);
    // Its 6 s S1 on that lap was shown, so it stays its best (and the race's)
    expect(panelAt(60, { driver: 2 }).laps[0].sectors[0]).toEqual(cell(10.5));
    expect(panelAt(60, { driver: 1 }).live!.sectors[0]).toEqual(cell(9, 'personal'));
  });

  it('drops the live lap once a car is disqualified', () => {
    expect(panelAt(79, { driver: 4 }).live).toMatchObject({ lap: 2 });
    expect(panelAt(85, { driver: 4 })).toMatchObject({ live: null, laps: [{ lap: 1 }] });
  });

  it('has no laps at all for a car that never started one', () => {
    const noStart = decodeTimeline({
      ...sampleTimeline,
      laps: { ...sampleTimeline.laps, 4: [] },
      sectors: { ...sampleTimeline.sectors, 4: [] },
      lapTimes: { ...sampleTimeline.lapTimes, 4: [] }
    });

    expect(panelAt(30, { driver: 4, decoded: noStart })).toMatchObject({ live: null, laps: [] });
  });

  it('reads a timeline without sectors (the landing excerpt) as laps with no times', () => {
    const bare = decodeTimeline({ ...sampleTimeline, sectors: {}, lapTimes: {} });

    expect(panelAt(45, { driver: 1, decoded: bare }).laps).toEqual([
      { lap: 1, sectors: [cell(null), cell(null), cell(null)], time: cell(null), pitted: false }
    ]);
  });

  describe('spoilers', () => {
    const moments = Array.from({ length: 201 }, (_, index) => index / 2);

    /* When a shown cell became known: its own end, or the lap's when that's unknown */
    const knownAt = (lap: DecodedLap, sector: number) =>
      lap.sectorEnds[sector] ?? lap.sectorEnds[2];
    const lapOf = (driver: number, lap: number) => timeline.driverLaps[driver][lap - 1];

    it('completes exactly the laps whose end has passed, newest first', () => {
      moments.forEach(time =>
        DRIVERS.forEach(driver => {
          const ended = timeline.driverLaps[driver]
            .filter(lap => lap.sectorEnds[2] !== null && lap.sectorEnds[2] <= time)
            .map(lap => lap.lap)
            .toReversed();
          expect(
            panelAt(time, { driver }).laps.map(lap => lap.lap),
            `car ${driver} at ${time}`
          ).toEqual(ended);
        })
      );
    });

    it('never shows a sector before its end', () => {
      moments.forEach(time =>
        DRIVERS.forEach(driver =>
          rowsOf(panelAt(time, { driver })).forEach(row =>
            row.sectors.forEach((shown, sector) => {
              if (shown === null) return;
              expect(
                knownAt(lapOf(driver, row.lap), sector),
                `car ${driver} at ${time}`
              ).not.toBeNull();
              expect(knownAt(lapOf(driver, row.lap), sector)!).toBeLessThanOrEqual(time);
            })
          )
        )
      );
    });

    /*
     * Every time shown by `time`, worked out from the laps directly: sectors from their end
     * (or the lap's), lap times from the line. A retired car's last sector still counts.
     */
    const shownBy = (time: number, pick: number | 'lap') =>
      DRIVERS.flatMap(driver =>
        timeline.driverLaps[driver].flatMap(lap => {
          const known = pick === 'lap' ? lap.sectorEnds[2] : knownAt(lap, pick);
          const value = pick === 'lap' ? lap.time : lap.sectors[pick];
          return known !== null && known <= time && value !== null ? [{ driver, value }] : [];
        })
      );

    const expectedMark = (
      shown: { driver: number; value: number }[],
      { driver, time }: { driver: number; time: number }
    ) => {
      if (time === Math.min(...shown.map(({ value }) => value))) return 'fastest';
      const own = shown.filter(other => other.driver === driver).map(({ value }) => value);
      return time === Math.min(...own) ? 'personal' : null;
    };

    it('colours only from what has shown by the moment, across every driver', () => {
      moments.forEach(time => {
        const rows = DRIVERS.flatMap(driver =>
          rowsOf(panelAt(time, { driver })).map((row): [number, LapRow] => [driver, row])
        );
        const check = (
          shown: LapCell | null,
          { driver, pick }: { driver: number; pick: number | 'lap' }
        ) => {
          if (shown === null || shown.time === null) return;
          expect(shown.mark, `car ${driver} ${pick} at ${time}`).toBe(
            expectedMark(shownBy(time, pick), { driver, time: shown.time })
          );
        };
        rows.forEach(([driver, row]) => {
          row.sectors.forEach((shown, sector) => check(shown, { driver, pick: sector }));
          check(row.time, { driver, pick: 'lap' });
        });
      });
    });
  });
});

describe('currentTyreAge', () => {
  const lap = (number: number): LapRow => ({
    lap: number,
    sectors: [null, null, null],
    time: null,
    pitted: false
  });
  /* [first lap, last lap (null while in use), age when fitted] */
  const stint = ([firstLap, lastLap, tyreAgeAtStart]: [number, number | null, number | null]) => ({
    compound: 'hard' as const,
    firstLap,
    lastLap,
    tyreAgeAtStart
  });

  it('is the age when fitted on the grid and on the stint’s first lap', () => {
    expect(currentTyreAge({ laps: [], stints: [stint([1, null, 0])] })).toBe(0);
    expect(
      currentTyreAge({ laps: [lap(1)], stints: [stint([1, 1, 0]), stint([2, null, 3])] })
    ).toBe(3);
  });

  it('adds the laps completed on the tyre', () => {
    expect(
      currentTyreAge({ laps: [lap(4), lap(3), lap(2), lap(1)], stints: [stint([2, null, 3])] })
    ).toBe(6);
  });

  it('stops counting at the end of a closed stint', () => {
    expect(currentTyreAge({ laps: [lap(5), lap(4)], stints: [stint([1, 4, 0])] })).toBe(4);
  });

  it('is null with no stint or an unknown age', () => {
    expect(currentTyreAge({ laps: [], stints: [] })).toBeNull();
    expect(currentTyreAge({ laps: [lap(1)], stints: [stint([1, null, null])] })).toBeNull();
  });

  it('follows the sample race: car 3 is 3 laps into used hards on lap 2, 4 on lap 3', () => {
    expect(currentTyreAge(panelAt(46, { driver: 3 }))).toBe(3);
    expect(currentTyreAge(panelAt(81, { driver: 3 }))).toBe(4);
  });
});
