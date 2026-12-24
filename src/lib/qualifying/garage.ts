/* A car this still (metres) for this long (seconds) is parked */
const STILL_METRES = 10;
const PARKED_FOR = 15;
/* Rolled about in its garage: two stops this close (seconds) are one */
const SAME_STOP = 20;
/* How far past the outermost garage still counts as being in the pits (metres) */
const GARAGE_MARGIN = 60;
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
 * When each car was in its garage, and when it stopped on track for good (null if it didn't), in
 * seconds into its series. The garages are where the cars are parked as the session starts. A car
 * that waits at the pit exit while the clock is stopped isn't out.
 */
export const garageTimes = (
  progress: Record<number, number[]>,
  { length, clockRuns }: { length: number; clockRuns: (second: number) => boolean }
) => {
  const parked = Object.entries(progress).map(([driver, series]) => ({
    driver: Number(driver),
    lastSecond: series.length - 1,
    spans: parkedSpans(series, length)
  }));
  const garages = parked.flatMap(({ spans }) => (spans[0]?.from === 0 ? spans[0].place : []));
  const first = Math.min(...garages) - GARAGE_MARGIN;
  const last = Math.max(...garages) + GARAGE_MARGIN;
  const inGarage = ({ place }: Parked) => place >= first && place <= last;

  return parked.map(({ driver, spans, lastSecond }) => {
    const final = spans.at(-1);
    const broken =
      final !== undefined &&
      !inGarage(final) &&
      final.to === lastSecond &&
      final.to - final.from >= STOPPED_FOR &&
      clockRuns(final.from);
    return {
      driver,
      garage: spans.filter(inGarage).map(({ from, to }) => ({ from, to })),
      stopped: broken ? final.from : null
    };
  });
};
