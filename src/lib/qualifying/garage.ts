/* A car this still (metres) for this long (seconds) is parked */
const STILL_METRES = 10;
const PARKED_FOR = 15;
/* Rolled about in its garage: two stops this close (seconds) are one */
const SAME_STOP = 20;
/* The garages stand together, over no more than this (metres); a stop this long is likely in one */
const GARAGES_METRES = 400;
const LONG_STOP = 60;
/* How far past the outermost garage still counts as being in the pits (metres) */
const GARAGE_MARGIN = 60;
/* A stopped car is pushed no further than this while the clock stands still (metres) */
const PUSHED_METRES = 300;
/* On track, only a stop this long (seconds) is for good: a car can wait to find a gap */
const STOPPED_FOR = 90;

/* Seconds into the series */
interface Parked {
  from: number;
  to: number;
  /* Metres round the lap from the line; negative before it */
  place: number;
}

const placeOnLap = (distance: number, length: number) => {
  const round = ((distance % length) + length) % length;
  return round > length / 2 ? round - length : round;
};

/* When and where a car was parked, from its distance once a second */
const parkedSpans = (series: number[], length: number) => {
  const spans: Parked[] = [];
  let from = 0;
  for (let second = 1; second <= series.length; second++) {
    if (second < series.length && series[second] - series[from] <= STILL_METRES) continue;
    const span = { from, to: second - 1, place: placeOnLap(series[from], length) };
    const last = spans.at(-1);
    if (span.to - span.from >= PARKED_FOR) {
      if (
        last &&
        span.from - last.to <= SAME_STOP &&
        Math.abs(span.place - last.place) < GARAGE_MARGIN
      ) {
        last.to = span.to;
      } else spans.push(span);
    }
    from = second;
  }
  return spans;
};

/*
 * Where the garages are, as places on the lap: the stretch that the most long stops are in. Not
 * where the cars start: they may be queuing at the pit exit, or have broken down on the way.
 */
const findGarages = (spans: Parked[]) => {
  const places = spans
    .filter(({ from, to }) => to - from >= LONG_STOP)
    .map(({ place }) => place)
    .toSorted((a, b) => a - b);
  const stretches = places.map((first, index) =>
    places.slice(index).filter(place => place <= first + GARAGES_METRES)
  );
  const fullest = stretches.reduce<number[]>(
    (most, stretch) => (stretch.length > most.length ? stretch : most),
    []
  );
  return { first: (fullest[0] ?? 0) - GARAGE_MARGIN, last: (fullest.at(-1) ?? 0) + GARAGE_MARGIN };
};

/* Whether a part's clock runs, stands still in a red flag, or the part is over or not begun */
export type ClockState = 'runs' | 'stopped' | 'off';

/*
 * When each car was in its garage, and when it stopped on track for good (null if it didn't), in
 * seconds into its series. A car that waits at the pit exit while the clock is stopped isn't out, but
 * one that stopped just before is, even if it was pushed aside since.
 */
export const garageTimes = (
  progress: Record<number, number[]>,
  { length, clockAt }: { length: number; clockAt: (second: number) => ClockState }
) => {
  const parked = Object.entries(progress).map(([driver, series]) => ({
    driver: Number(driver),
    series,
    spans: parkedSpans(series, length)
  }));
  const { first, last } = findGarages(parked.flatMap(({ spans }) => spans));
  const inGarage = ({ place }: Parked) => place >= first && place <= last;

  const stoppedWhileRunning = (series: number[], from: number) => {
    let second = from;
    while (second > 0 && clockAt(second) === 'stopped') second--;
    return clockAt(second) === 'runs' && series[from] - series[second] <= PUSHED_METRES;
  };

  // As a car that breaks down after the flag does, when its driver goes through all the same
  const isStillWhileRunning = ({ from, to }: Parked) => {
    let seconds = 0;
    for (let second = from; second <= to; second++) if (clockAt(second) === 'runs') seconds++;
    return seconds >= STOPPED_FOR;
  };

  return parked.map(({ driver, spans, series }) => {
    const final = spans.at(-1);
    const broken =
      final !== undefined &&
      !inGarage(final) &&
      final.to === series.length - 1 &&
      final.to - final.from >= STOPPED_FOR &&
      (stoppedWhileRunning(series, final.from) || isStillWhileRunning(final));
    // Before anyone pushed it aside
    const stop = spans.find(
      ({ from, to }) => final && series[final.from] - series[to] <= PUSHED_METRES
    );
    return {
      driver,
      garage: spans.filter(inGarage).map(({ from, to }) => ({ from, to })),
      stopped: broken ? (stop ?? final).from : null
    };
  });
};
