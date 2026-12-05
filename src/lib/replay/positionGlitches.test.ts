// @vitest-environment node
import { removePositionGlitches, GlitchOptions } from './positionGlitches';
import { ReplayTimeline } from './types';

type Events = ReplayTimeline['positions'];

/*
 * Six cars, lights out at 10 s: car n runs at 60 − n m/s, so their locations keep them in number
 * order (10 m apart after 10 s). Times are tenths from t0.
 */
const CARS = [1, 2, 3, 4, 5, 6];
const progress = Object.fromEntries(
  CARS.map(car => [
    car,
    Array.from({ length: 61 }, (_, second) => Math.max(second - 10, 0) * (60 - car))
  ])
);
const options: GlitchOptions = {
  progress,
  pits: [],
  trackStatus: [],
  lightsOut: 100,
  chequered: 600
};
const grid: Events = CARS.map(car => [0, car, car]);

/* Car 1 (the leader on track) reported P4 at 20 s, the three behind it moving up, until `back` */
const leaderSlide = (back: number): Events => [
  ...grid,
  [200, 1, 4],
  [200, 2, 1],
  [200, 3, 2],
  [200, 4, 3],
  [back, 1, 1],
  [back, 2, 2],
  [back, 3, 3],
  [back, 4, 4]
];

/* Every car's place after each time's events */
const rankings = (events: Events) => {
  const state = new Map<number, number>();
  const byTime = new Map<number, Map<number, number>>();
  events.forEach(([time, car, position]) => {
    state.set(car, position);
    byTime.set(time, new Map(state));
  });
  return byTime;
};

/* Every car's place at `time`, by car */
const placesAt = (events: Events, time: number) =>
  Object.fromEntries(
    events.filter(([at]) => at <= time).map(([, car, position]) => [car, position])
  );

describe('removePositionGlitches', () => {
  it('drops a burst of false places that puts itself right, and the cars it displaced', () => {
    const { events, glitches } = removePositionGlitches(leaderSlide(215), options);

    expect(events).toEqual(grid);
    expect(glitches).toEqual([{ driver: 1, from: 200, to: 215, reported: [4], located: 1 }]);
  });

  it('leaves out a car whose location disagrees for longer than a burst lasts', () => {
    // Car 6's location has it leading all race (a pit-lane start placed ahead of the grid):
    // counted, it would put car 1 second on location, only two places off
    const wrongCar6 = {
      ...options,
      progress: { ...progress, 6: progress[6].map((metres, second) => metres + second * 50) }
    };

    expect(removePositionGlitches(leaderSlide(215), wrongCar6).events).toEqual(grid);
  });

  it('keeps one car per place through a stepwise slide, with genuine swaps inside it', () => {
    // Car 1 slides a place every 0.1 s to P6 (from P3 it's off its location); cars 2 and 3
    // swap meanwhile, which stands; all of the slide is undone at 22 s
    const slide: Events = [
      ...grid,
      [200, 1, 2],
      [200, 2, 1],
      [201, 1, 3],
      [201, 3, 2],
      [202, 1, 4],
      [202, 4, 3],
      [203, 1, 5],
      [203, 5, 4],
      [204, 1, 6],
      [204, 6, 5],
      [206, 2, 2],
      [206, 3, 1],
      [220, 1, 1],
      [220, 3, 2],
      [220, 2, 3],
      [220, 4, 4],
      [220, 5, 5],
      [220, 6, 6]
    ];
    const { events, glitches } = removePositionGlitches(slide, options);

    expect(glitches).toEqual([
      expect.objectContaining({ driver: 1, from: 202, to: 220, reported: [4, 5, 6] })
    ]);
    rankings(events).forEach(places => {
      expect([...places.values()].toSorted((a, b) => a - b)).toEqual(CARS);
    });
    // Up to P3 car 1 is under 3 places off its location, so those reports stand
    expect(placesAt(events, 201)).toEqual({ 1: 3, 2: 1, 3: 2, 4: 4, 5: 5, 6: 6 });
    // From P4 it holds P3, and the swap ahead of it shows when reported
    expect(placesAt(events, 204)).toEqual({ 1: 3, 2: 1, 3: 2, 4: 4, 5: 5, 6: 6 });
    expect(placesAt(events, 206)).toEqual({ 1: 3, 2: 2, 3: 1, 4: 4, 5: 5, 6: 6 });
    expect(placesAt(events, 220)).toEqual({ 1: 1, 2: 3, 3: 2, 4: 4, 5: 5, 6: 6 });
  });

  it.each([
    [
      'a place swapped and taken back',
      [...grid, [200, 2, 3], [200, 3, 2], [210, 2, 2], [210, 3, 3]]
    ],
    ['a big move that lasts', [...grid, [200, 1, 4], [200, 2, 1], [200, 3, 2], [200, 4, 3]]],
    ['a false place corrected after more than 3 s', leaderSlide(235)],
    [
      'a place only two off the location',
      [...grid, [200, 1, 3], [200, 2, 1], [200, 3, 2], [215, 1, 1], [215, 2, 2], [215, 3, 3]]
    ]
  ] as [string, Events][])('keeps %s', (_, reported) => {
    expect(removePositionGlitches(reported, options)).toEqual({ events: reported, glitches: [] });
  });

  it.each([
    ['in the pit lane', { pits: [[1, 230, 100]] }],
    ['retired', { progress: { ...progress, 1: progress[1].slice(0, 16) } }],
    ['under a red flag', { trackStatus: [[150, 250, 'red']] }],
    ['just after a red flag', { trackStatus: [[50, 150, 'red']] }],
    ['with stale location', { untrusted: [1] }],
    ['before lights out', { lightsOut: 300, chequered: 600 }],
    ['after the chequered flag', { chequered: 150 }]
  ] as [string, Partial<GlitchOptions>][])(
    'leaves positions alone for a car %s (location can’t judge them)',
    (_, changed) => {
      const reported = leaderSlide(215);
      expect(removePositionGlitches(reported, { ...options, ...changed }).events).toEqual(reported);
    }
  );
});
