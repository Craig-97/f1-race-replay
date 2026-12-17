import { ReplayTimeline } from './types';

type PositionEvent = ReplayTimeline['positions'][number];

/*
 * OpenF1 sometimes reports a burst of false positions that puts itself right within a few
 * seconds: 2026 Qatar, 7.4-10 s after lights out, has Russell P1 > P13 > P1 and Norris
 * P3 > P22 > P7 while the cars' locations keep Russell first throughout. A reported position is
 * dropped only when both hold:
 * - it's at least MIN_PLACES from where the car's location puts it among the cars around it, and
 * - the car's next position that agrees with its location comes within MAX_GLITCH_TENTHS.
 * Genuine quick swaps (a place given and taken back) are under MIN_PLACES; spins, damage, stops
 * and retirements persist, so neither is touched. Measured on 12 races from 2025-26: Qatar's
 * runs last 0.5-2.1 s and sit 3-16 places off; 2 places would also catch one-place swaps in 7
 * other races (2025 Australia's late NOR / RUS swap among them), and 4 misses 6 of Qatar's 16.
 */
const MIN_PLACES = 3;
const MAX_GLITCH_TENTHS = 30;
/*
 * How many cars the location must pass during a run to show the reports were right and it lagged.
 * In every false run measured it passed at most one (cars displaced by Qatar's burst drift back a
 * place at a time while their locations stand still)
 */
const CATCH_UP_PLACES = 2;
// Location isn't trusted this long either side of the time in the pit lane (glitchy in the
// lane, and the outline doesn't follow it) or after a red flag (cars restart from the lane)
const PIT_MARGIN_TENTHS = 50;
const RED_FLAG_MARGIN_TENTHS = 200;

export interface GlitchOptions {
  /* Metres once a second from t0 per car (not delta-encoded); ends when the car retires */
  progress: Record<number, ArrayLike<number>>;
  /* As in the timeline: [driver, pit exit, tenths in the lane] */
  pits: ReplayTimeline['pits'];
  /* As in the timeline: [from, to, kind] */
  trackStatus: ReplayTimeline['trackStatus'];
  /* Tenths from t0 */
  lightsOut: number;
  chequered: number;
  /* Cars whose location is stale or missing: never judged, and left out of every comparison */
  untrusted?: number[];
}

/* A run of a car's reported positions dropped as false, [from, to) in tenths from t0 */
export interface PositionGlitch {
  driver: number;
  from: number;
  to: number;
  /* What OpenF1 reported in the run, in order */
  reported: number[];
  /* Where the car's location put it at the start of the run */
  located: number;
}

interface Judgement {
  time: number;
  position: number;
  /* Reported position this far from the located one; null = can't tell (location not trusted) */
  off: number | null;
  /* Metres of every car compared at this time, by car (empty when location can't judge) */
  distances: Map<number, number>;
  /* The same just before this report */
  offBefore: number | null;
  /* The car's reported position before this report */
  previous: number | undefined;
}

/* A car's metres at `seconds`, or null once its series has ended */
const distanceAt = (series: ArrayLike<number> | undefined, seconds: number) => {
  if (!series || series.length === 0 || seconds > series.length - 1) return null;
  const low = Math.floor(seconds);
  const high = Math.min(low + 1, series.length - 1);
  return series[low] + (series[high] - series[low]) * (seconds - low);
};

/* Group consecutive events with the same time */
const batches = (events: PositionEvent[]) => {
  const groups: PositionEvent[][] = [];
  events.forEach(event => {
    const last = groups.at(-1);
    if (last && last[0][0] === event[0]) last.push(event);
    else groups.push([event]);
  });
  return groups;
};

/*
 * Each car's place among the `cars` by reported position, and by location (furthest first):
 * both counted among the same cars, so retired, pitting and untrusted cars don't shift either
 */
const places = (
  reported: Map<number, number>,
  { located, cars }: { located: Map<number, number>; cars: number[] }
) => {
  const placeBy = (value: (car: number) => number, car: number) =>
    1 + cars.filter(other => other !== car && value(other) < value(car)).length;
  return (car: number) => ({
    reported: placeBy(other => reported.get(other) ?? Infinity, car),
    located: placeBy(other => -located.get(other)!, car)
  });
};

/* Per car, [from, to] spans in tenths */
type Spans = Map<number, [number, number][]>;

const covers = (spans: Spans, { car, time }: { car: number; time: number }) =>
  spans.get(car)?.some(([from, to]) => time >= from && time <= to) ?? false;

/* The cars whose location can be compared at `time` (tenths), with their distances */
const comparableCars = (
  time: number,
  { options, distrusted }: { options: GlitchOptions; distrusted: Spans }
): Map<number, number> => {
  const { progress, pits, untrusted = [] } = options;
  const located = new Map<number, number>();
  Object.entries(progress).forEach(([key, series]) => {
    const car = Number(key);
    if (untrusted.includes(car) || covers(distrusted, { car, time })) return;
    const inLane = pits.some(
      ([driver, exit, lane]) =>
        driver === car &&
        time >= exit - lane - PIT_MARGIN_TENTHS &&
        time <= exit + PIT_MARGIN_TENTHS
    );
    const distance = distanceAt(series, time / 10);
    if (!inLane && distance !== null) located.set(car, distance);
  });
  return located;
};

/*
 * Whether location can judge positions at `time`: racing, and not during or just after a red flag
 */
const isJudged = (time: number, options: GlitchOptions) =>
  time > options.lightsOut &&
  time < options.chequered &&
  !options.trackStatus.some(
    ([from, to, kind]) => kind === 'red' && time >= from && time <= to + RED_FLAG_MARGIN_TENTHS
  );

/*
 * Where a car's reported place and its location disagree by MIN_PLACES or more for longer than a
 * false burst lasts. One of the two is wrong for a while (a pit-lane start the outline places
 * ahead of the grid, stale location filled in from the lap timing), and nothing says which, so
 * the car is left out of every comparison there: kept, it would shift every other car's place.
 */
const lastingDisagreements = (groups: PositionEvent[][], options: GlitchOptions): Spans => {
  const reported = new Map<number, number>();
  const since = new Map<number, number>();
  const spans: Spans = new Map();
  const close = (car: number, time: number) => {
    const from = since.get(car)!;
    if (time - from > MAX_GLITCH_TENTHS) spans.set(car, [...(spans.get(car) ?? []), [from, time]]);
    since.delete(car);
  };
  groups.forEach(group => {
    const time = group[0][0];
    group.forEach(([, car, position]) => reported.set(car, position));
    const located = isJudged(time, options)
      ? comparableCars(time, { options, distrusted: new Map() })
      : new Map<number, number>();
    const cars = [...located.keys()].filter(car => reported.has(car));
    const placeOf = places(reported, { located, cars });
    [...since.keys()].filter(car => !located.has(car)).forEach(car => close(car, time));
    cars.forEach(car => {
      const place = placeOf(car);
      const off = Math.abs(place.reported - place.located) >= MIN_PLACES;
      if (off && !since.has(car)) since.set(car, time);
      if (!off && since.has(car)) close(car, time);
    });
  });
  [...since.keys()].forEach(car => close(car, Infinity));
  return spans;
};

/* Every report judged against the cars' locations, by car */
const judge = (
  groups: PositionEvent[][],
  { options, distrusted }: { options: GlitchOptions; distrusted: Spans }
) => {
  const reported = new Map<number, number>();
  const judgements = new Map<number, Judgement[]>();
  groups.forEach(group => {
    const time = group[0][0];
    const judged = isJudged(time, options);
    const located = judged
      ? comparableCars(time, { options, distrusted })
      : new Map<number, number>();
    const cars = [...located.keys()];
    const placesIn = (state: Map<number, number>) => {
      const placeOf = places(state, { located, cars: cars.filter(car => state.has(car)) });
      return (car: number) => (judged && located.has(car) && state.has(car) ? placeOf(car) : null);
    };
    const offOf = (place: { reported: number; located: number } | null) =>
      place && Math.abs(place.reported - place.located);
    const before = placesIn(new Map(reported));
    const previous = new Map(group.map(([, car]) => [car, reported.get(car)]));
    const offBefore = new Map(group.map(([, car]) => [car, offOf(before(car))]));
    group.forEach(([, car, position]) => reported.set(car, position));
    const after = placesIn(reported);
    const lastByCar = new Map(group.map(([, car, position]) => [car, position]));
    lastByCar.forEach((position, car) => {
      const list = judgements.get(car) ?? [];
      list.push({
        time,
        position,
        off: offOf(after(car)),
        distances: located,
        offBefore: offBefore.get(car) ?? null,
        previous: previous.get(car)
      });
      judgements.set(car, list);
    });
  });
  return judgements;
};

/*
 * How many cars the car's location passed between two of its reports, the way it was reported
 * moving at `from` (gaining or losing places). Only cars compared at both times count, so a car
 * entering or leaving the comparison (pit lane, retirement) doesn't look like a pass.
 */
const passedOnTrack = (car: number, { from, to }: { from: Judgement; to: Judgement }) => {
  const gained = from.position < (from.previous ?? from.position);
  const ahead = (distances: Map<number, number>, other: number) =>
    distances.get(other)! > distances.get(car)!;
  return [...from.distances.keys()].filter(
    other =>
      other !== car &&
      to.distances.has(other) &&
      ahead(from.distances, other) === gained &&
      ahead(to.distances, other) !== gained
  ).length;
};

/*
 * A car's false runs: from a report that is MIN_PLACES off its location (the one before it
 * wasn't) to its next report that agrees again, within MAX_GLITCH_TENTHS. The run must also take
 * the car MIN_PLACES from where it was reported before it, so a car the location already puts a
 * place or two off can still swap a place and take it back. A run whose reports stay put (the
 * report that ends it is under MIN_PLACES from them) while the car's location passes
 * CATCH_UP_PLACES cars or more the same way is a genuine move the once-a-second location lagged
 * behind (a big gain at the start, cars 8 m apart), so it stands.
 */
const glitchesOf = (
  car: number,
  { judgements, located }: { judgements: Judgement[]; located: (time: number) => number }
) => {
  const found: PositionGlitch[] = [];
  for (let start = 0; start < judgements.length; start++) {
    const first = judgements[start];
    const startsOff = first.off !== null && first.off >= MIN_PLACES;
    if (!startsOff || first.offBefore === null || first.offBefore >= MIN_PLACES) continue;
    for (let end = start + 1; end < judgements.length; end++) {
      const next = judgements[end];
      if (next.time - first.time > MAX_GLITCH_TENTHS || next.off === null) break;
      if (next.off < MIN_PLACES) {
        const reported = judgements.slice(start, end).map(j => j.position);
        const furthest = (from: number) => Math.max(...reported.map(p => Math.abs(p - from)));
        const moved = first.previous === undefined ? 0 : furthest(first.previous);
        // A real move stays reported while the location catches up with it
        const caughtUp =
          furthest(next.position) < MIN_PLACES &&
          passedOnTrack(car, { from: first, to: next }) >= CATCH_UP_PLACES;
        if (moved < MIN_PLACES || caughtUp) break;
        found.push({
          driver: car,
          from: first.time,
          to: next.time,
          reported,
          located: located(first.time)
        });
        start = end - 1;
        break;
      }
    }
  }
  return found;
};

/*
 * The ranking at a time inside a false run: each car in a run keeps the place it had when its
 * run began, and the others fill the remaining places in their reported order. Always one car
 * per place, 1 to the number of cars.
 */
const heldRanking = ({
  reported,
  held,
  shown
}: {
  reported: Map<number, number>;
  held: Map<number, number>;
  shown: Map<number, number>;
}) => {
  const count = reported.size;
  const taken = new Map<number, number>();
  const free = (from: number) => {
    let place = Math.min(Math.max(from, 1), count);
    while (taken.has(place) && place < count) place++;
    while (taken.has(place)) place--;
    return place;
  };
  [...held]
    .toSorted(([a, placeA], [b, placeB]) => placeA - placeB || a - b)
    .forEach(([car, place]) => taken.set(free(place), car));
  const others = [...reported.keys()]
    .filter(car => !held.has(car))
    .toSorted(
      (a, b) =>
        reported.get(a)! - reported.get(b)! ||
        (shown.get(a) ?? Infinity) - (shown.get(b) ?? Infinity) ||
        a - b
    );
  let place = 1;
  others.forEach(car => {
    while (taken.has(place)) place++;
    taken.set(place, car);
  });
  return new Map([...taken].map(([slot, car]) => [car, slot]));
};

/*
 * Drops OpenF1's self-correcting false positions (see MIN_PLACES), for the full replay and the
 * excerpt alike. `events` are the timeline's `positions` (grid at time 0, then changes in time
 * order). While any car is in a false run, the ranking holds those cars at their places and
 * re-ranks the rest, so places stay unique; when the runs end, every car returns to what OpenF1
 * reports. Outside false runs the events pass through unchanged.
 */
export const removePositionGlitches = (events: PositionEvent[], options: GlitchOptions) => {
  const groups = batches(events);
  const distrusted = lastingDisagreements(groups, options);
  const judgements = judge(groups, { options, distrusted });
  const glitches = [...judgements].flatMap(([car, list]) =>
    glitchesOf(car, {
      judgements: list,
      located: time => {
        const located = comparableCars(time, { options, distrusted });
        const mine = located.get(car)!;
        return 1 + [...located.values()].filter(distance => distance > mine).length;
      }
    })
  );
  if (glitches.length === 0) return { events, glitches };

  const reported = new Map<number, number>();
  const shown = new Map<number, number>();
  const held = new Map<number, number>();
  const kept: PositionEvent[] = [];
  groups.forEach(group => {
    const time = group[0][0];
    const inSync = [...reported].every(([car, place]) => shown.get(car) === place);
    group.forEach(([, car, position]) => reported.set(car, position));
    // Cars in a run hold the place shown when it began
    glitches.forEach(glitch => {
      if (glitch.from === time) held.set(glitch.driver, shown.get(glitch.driver) ?? Infinity);
      if (glitch.to === time) held.delete(glitch.driver);
    });
    const anyHeld = held.size > 0;
    if (!anyHeld && inSync) {
      kept.push(...group);
      group.forEach(([, car, position]) => shown.set(car, position));
      return;
    }
    // In a run, or its end: move every car whose shown place differs to the ranking
    const target = anyHeld ? heldRanking({ reported, held, shown }) : reported;
    target.forEach((place, car) => {
      if (shown.get(car) === place) return;
      kept.push([time, car, place]);
      shown.set(car, place);
    });
  });
  return { events: kept, glitches };
};
