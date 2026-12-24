// @vitest-environment node
import { removePositionGlitches, GlitchOptions } from './positionGlitches';
import { ReplayTimeline } from './types';

type Events = ReplayTimeline['positions'];

/* Cars run at 60 − n m/s from 10 s, so their locations keep them in number order */
const carsUpTo = (count: number) => Array.from({ length: count }, (_, index) => index + 1);
const running = (count: number) =>
  Object.fromEntries(
    carsUpTo(count).map(car => [
      car,
      Array.from({ length: 121 }, (_, second) => Math.max(second - 10, 0) * (60 - car))
    ])
  );
const options: GlitchOptions = {
  progress: running(8),
  pits: [],
  trackStatus: [],
  lightsOut: 100,
  chequered: 1100
};
const grid: Events = carsUpTo(8).map(car => [0, car, car]);

/* The events that take the ranking to `order` (cars, first place first) at `time` */
const to = (order: number[], time: number): Events =>
  order.map((car, index) => [time, car, index + 1]);

/* Every car's place after the last event of each time */
const rankings = (events: Events) => {
  const state = new Map<number, number>();
  const byTime: [number, Map<number, number>][] = [];
  events.forEach(([time, car, position], index) => {
    state.set(car, position);
    if (events[index + 1]?.[0] !== time) byTime.push([time, new Map(state)]);
  });
  return byTime;
};

const expectOneCarPerPlace = (events: Events) => {
  const times = events.map(([time]) => time);
  expect(times).toEqual(times.toSorted((a, b) => a - b));
  rankings(events).forEach(([, places]) => {
    expect([...places.values()].toSorted((a, b) => a - b)).toEqual(carsUpTo(places.size));
  });
};

const CORRECT = carsUpTo(8);
/* Car 1 reported fourth */
const SLID = [2, 3, 4, 1, 5, 6, 7, 8];

describe('removePositionGlitches edge cases', () => {
  it.each([
    { verb: 'drops', back: 230, length: grid.length },
    { verb: 'keeps', back: 231, length: grid.length + 16 }
  ])('$verb a false run corrected at $back tenths, from 200', ({ back, length }) => {
    const { events } = removePositionGlitches(
      [...grid, ...to(SLID, 200), ...to(CORRECT, back)],
      options
    );

    expect(events).toHaveLength(length);
  });

  it.each([
    { verb: 'drops', exit: 149, kept: false },
    { verb: 'keeps', exit: 150, kept: true }
  ])('$verb a run when the car left the pit lane at $exit tenths', ({ exit, kept }) => {
    const reported = [...grid, ...to(SLID, 200), ...to(CORRECT, 215)];
    const { events } = removePositionGlitches(reported, {
      ...options,
      pits: [[1, exit, 40, null]]
    });

    expect(events.some(([time, car]) => time === 200 && car === 1)).toBe(kept);
  });

  it('drops two overlapping runs, then returns every car to what is reported', () => {
    // Car 1 is reported fourth from 20 s to 21.5 s; car 5 eighth from 21 s to 22.5 s
    const reported = [
      ...grid,
      ...to(SLID, 200),
      ...to([2, 3, 4, 1, 6, 7, 8, 5], 210),
      ...to([1, 2, 3, 4, 6, 7, 8, 5], 215),
      ...to(CORRECT, 225)
    ];
    const { events, glitches } = removePositionGlitches(reported, options);

    expect(glitches.map(({ driver }) => driver)).toEqual([1, 5]);
    expect(events).toEqual(grid);
  });

  it('keeps a false place that is never corrected', () => {
    const reported = [...grid, ...to(SLID, 200)];

    expect(removePositionGlitches(reported, options).events).toEqual(reported);
  });

  it('copes with no events, and with cars that have no location at all', () => {
    expect(removePositionGlitches([], options)).toEqual({ events: [], glitches: [] });
    const reported = [...grid, ...to(SLID, 200), ...to(CORRECT, 215)];
    expect(removePositionGlitches(reported, { ...options, progress: {} }).events).toEqual(reported);
  });

  /*
   * Ten cars 8 m apart on the grid, lights out at 10 s, all at 50 m/s; car 10 also gains the
   * metres in `gain` over the first seconds (8 m passes a car, 32 m four)
   */
  const startWith = (gain: number[]): GlitchOptions => ({
    ...options,
    progress: Object.fromEntries(
      carsUpTo(10).map(car => [
        car,
        Array.from(
          { length: 121 },
          (_, second) =>
            100 -
            8 * (car - 1) +
            Math.max(second - 10, 0) * 50 +
            (car === 10 ? gain[Math.min(Math.max(second - 10, 0), gain.length - 1)] : 0)
        )
      ])
    )
  });
  const startGrid = carsUpTo(10).map((car): Events[number] => [0, car, car]);

  /* `cars` head for the pit lane: left out of the comparison from 12 s, mid-run */
  const pitting = (cars: number[]): GlitchOptions['pits'] => cars.map(car => [car, 300, 130, null]);

  it.each([
    { cars: 'no car', pits: [] },
    { cars: 'three cars ahead', pits: pitting([1, 2, 3]) }
  ])(
    'keeps a big gain at the start while the car’s location catches up, with $cars pitting',
    ({ pits }) => {
      // Car 10's timing has it P6 at 10.8 s, but its once-a-second location only passes cars 9
      // to 6 by 13 s; at 13.2 s it's reported P5, which the location (P6 then) agrees with, all
      // within 3 s of the jump
      const reported: Events = [
        ...startGrid,
        ...to([1, 2, 3, 4, 5, 10, 6, 7, 8, 9], 108).slice(5),
        [132, 10, 5],
        [132, 5, 6]
      ];

      expect(removePositionGlitches(reported, { ...startWith([0, 0, 12, 36, 48]), pits })).toEqual({
        events: reported,
        glitches: []
      });
    }
  );

  it.each([
    { cars: 'no car', pits: [] },
    { cars: 'a car ahead', pits: pitting([3]) }
  ])(
    'drops a false gain at the start that drifts back while the location passes one car, with $cars pitting',
    ({ pits }) => {
      // As 2026 Qatar's HAM: reported P10 > P7, then P8 at 13.2 s, while the location only
      // passes car 9
      const reported: Events = [
        ...startGrid,
        ...to([1, 2, 3, 4, 5, 6, 10, 7, 8, 9], 108).slice(6),
        [132, 10, 8],
        [132, 7, 7]
      ];
      const { glitches } = removePositionGlitches(reported, { ...startWith([0, 0, 12]), pits });

      expect(glitches).toEqual([{ driver: 10, from: 108, to: 132, reported: [7], located: 10 }]);
    }
  );

  it('keeps one car per place and the final order through random bursts, stops and pit stops', () => {
    // A fixed-seed generator, so a failure repeats
    let seed = 7;
    const random = (below: number) => {
      seed = (seed * 48271) % 2147483647;
      return seed % below;
    };
    let dropped = 0;
    for (let run = 0; run < 500; run++) {
      const events: Events = [...grid];
      let order = CORRECT;
      let time = 101;
      while (time < 1000) {
        const next = random(3) === 0 ? [...CORRECT] : [...order];
        if (next.join() !== CORRECT.join() || random(2) === 0) {
          const [car] = next.splice(random(next.length), 1);
          next.splice(random(next.length + 1), 0, car);
        }
        next.forEach((car, index) => {
          if (order[index] !== car) events.push([time, car, index + 1]);
        });
        order = next;
        time += 1 + random(18);
      }
      events.push(...to(CORRECT, 1050).filter(([, car, position]) => order[position - 1] !== car));
      const retired = 1 + random(8);
      const result = removePositionGlitches(events, {
        ...options,
        progress: {
          ...options.progress,
          [retired]: running(8)[retired].slice(0, 20 + random(100))
        },
        pits: [[1 + random(8), 200 + random(700), 220, null]],
        untrusted: random(4) === 0 ? [1 + random(8)] : []
      });
      dropped += result.glitches.length;

      expectOneCarPerPlace(result.events);
      expect(rankings(result.events).at(-1)![1]).toEqual(rankings(events).at(-1)![1]);
    }
    // The runs above do exercise the filter
    expect(dropped).toBeGreaterThan(500);
  });
});
