import { CarSample, Lap } from '~/lib/openf1';
import { LapTelemetry, TELEMETRY_STEPS } from '~/lib/season';

type TimedLap = Lap & { startTime: number; duration: number };

// A lap has ~330 samples; far fewer means the feed dropped out
const MIN_SAMPLES = 100;
const KMH_TO_MS = 1 / 3.6;

/* The driver's quickest lap with a start, so its telemetry can be asked for */
export const quickestLap = (laps: Lap[], driverNumber: number) =>
  laps
    .filter(
      (lap): lap is TimedLap =>
        lap.driverNumber === driverNumber && lap.startTime !== null && lap.duration !== null
    )
    .toSorted((a, b) => a.duration - b.duration)
    .at(0);

const between = ({ from, to, share }: { from: number; to: number; share: number }) =>
  from + (to - from) * share;

/*
 * A lap's telemetry at even distances from the line, so two drivers' laps line up corner by
 * corner. Distance is worked out from speed, so each lap's own length stands for one lap of the
 * track. Null when there are too few samples.
 */
export const buildTelemetry = (samples: CarSample[], lap: TimedLap): LapTelemetry | null => {
  const end = lap.startTime + lap.duration * 1000;
  const own = samples.toSorted((a, b) => a.time - b.time);
  if (own.filter(s => s.time >= lap.startTime && s.time <= end).length < MIN_SAMPLES) return null;

  // Metres since the first sample, by the average speed between each two
  const distance = [0];
  for (let i = 1; i < own.length; i++) {
    const speed = ((own[i - 1].speed + own[i].speed) / 2) * KMH_TO_MS;
    distance.push(distance[i - 1] + (speed * (own[i].time - own[i - 1].time)) / 1000);
  }
  const distanceAt = (time: number) => {
    const next = own.findIndex(sample => sample.time >= time);
    if (next <= 0) return next === 0 ? 0 : distance.at(-1)!;
    const share = (time - own[next - 1].time) / (own[next].time - own[next - 1].time);
    return between({ from: distance[next - 1], to: distance[next], share });
  };
  const start = distanceAt(lap.startTime);
  const length = distanceAt(end) - start;

  const at = Array.from({ length: TELEMETRY_STEPS }, (_, step) => {
    const wanted = start + (length * step) / (TELEMETRY_STEPS - 1);
    const reached = distance.findIndex(metres => metres >= wanted);
    // Rounding can put the last step just past a feed that ended early
    const next = reached === -1 ? distance.length - 1 : Math.max(1, reached);
    const span = distance[next] - distance[next - 1];
    const share = span > 0 ? Math.min(1, Math.max(0, (wanted - distance[next - 1]) / span)) : 0;
    return { from: own[next - 1], to: own[next], share };
  });
  const smooth = (key: 'speed' | 'throttle') =>
    at.map(({ from, to, share }) => Math.round(between({ from: from[key], to: to[key], share })));
  // On or off, and whole gears: nothing in between
  const nearest = (key: 'brake' | 'gear') =>
    at.map(({ from, to, share }) => (share < 0.5 ? from : to)[key]);

  return {
    driverNumber: lap.driverNumber,
    lapNumber: lap.lapNumber,
    time: lap.duration,
    length: Math.round(length),
    speed: smooth('speed'),
    // OpenF1 sends 104 for a missing reading
    throttle: smooth('throttle').map(value => Math.min(value, 100)),
    brake: nearest('brake').map(value => Math.min(value, 100)),
    gear: nearest('gear')
  };
};
