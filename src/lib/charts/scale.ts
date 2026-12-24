import { ChartDomain, ChartSeries, ChartTick } from './types';

/* How far along the x axis a step is, in % */
export const stepX = (step: number, steps: number) => (steps > 1 ? (step / (steps - 1)) * 100 : 0);

/* How far down the plot a value is, in % */
export const valueY = (value: number, { min, max, inverted = false }: ChartDomain) => {
  const share = max === min ? 0.5 : (value - min) / (max - min);
  return (inverted ? share : 1 - share) * 100;
};

/* The step nearest a place along the x axis (0 to 1) */
export const stepAt = (share: number, steps: number) =>
  Math.round(Math.min(1, Math.max(0, share)) * (steps - 1));

const round = (value: number) => Math.round(value * 100) / 100;

/*
 * A series as an SVG path in a 100 × 100 box, broken where it has no value. A value on its own is
 * a zero-length line, which a round cap draws as a dot.
 */
export const linePath = (values: ChartSeries['values'], domain: ChartDomain) => {
  let path = '';
  values.forEach((value, step) => {
    if (value === null) return;
    const point = `${round(stepX(step, values.length))} ${round(valueY(value, domain))}`;
    const joined = step > 0 && values[step - 1] !== null;
    const alone = !joined && (values[step + 1] ?? null) === null;
    path += `${joined ? 'L' : 'M'}${point}${alone ? 'h0' : ''}`;
  });
  return path;
};

interface TickOptions {
  /* About how many; the step is rounded to 1, 2 or 5 times a power of ten */
  count?: number;
  format?: (value: number) => string;
}

/* Round-numbered ticks inside a range, both ends included when they're round */
export const niceTicks = (
  { min, max }: Pick<ChartDomain, 'min' | 'max'>,
  { count = 4, format = String }: TickOptions = {}
): ChartTick[] => {
  if (max <= min) return [];
  const rough = (max - min) / count;
  const power = 10 ** Math.floor(Math.log10(rough));
  const size = [1, 2, 5, 10].map(step => step * power).find(step => step >= rough) ?? 10 * power;
  const first = Math.ceil(min / size - 1e-9);
  const last = Math.floor(max / size + 1e-9);
  return Array.from({ length: last - first + 1 }, (_, index) => {
    // Clears the floating point dust of 3 × 0.1
    const at = Number(((first + index) * size).toPrecision(12));
    return { at, label: format(at) };
  });
};

/* The series whose value at a step is nearest a place down the plot (0 to 1); null without any */
export const nearestSeries = (
  series: ChartSeries[],
  { step, share, domain }: { step: number; share: number; domain: ChartDomain }
) => {
  let nearest: { id: string; distance: number } | null = null;
  for (const { id, values } of series) {
    const value = values[step] ?? null;
    if (value === null) continue;
    const distance = Math.abs(valueY(value, domain) - share * 100);
    if (!nearest || distance < nearest.distance) nearest = { id, distance };
  }
  return nearest?.id ?? null;
};

interface CountTickOptions {
  /* About how many */
  count?: number;
  /* What the first step counts: 1 for a chart from lap 1, 0 for one from the grid */
  first?: number;
}

/* Round-numbered ticks for steps that count something (laps, rounds), and the first one */
export const countTicks = (steps: number, { count = 6, first = 1 }: CountTickOptions = {}) => {
  const last = first + steps - 1;
  const ticks = niceTicks({ min: first, max: last }, { count }).filter(
    // Clear of the first one's label, and whole
    ({ at }) => Number.isInteger(at) && at > first + (steps - 1) / 16
  );
  return [first, ...ticks.map(tick => tick.at)].map(at => ({ at: at - first, label: String(at) }));
};

/* The least room between two labels at the lines' ends, in % of the plot's height */
const LABEL_GAP = 5;

/* The labels that fit at the lines' ends without touching, from the first of the series down */
export const spacedLabels = (series: ChartSeries[], domain: ChartDomain) => {
  const kept: { id: string; at: number }[] = [];
  for (const { id, values } of series) {
    const at = values.at(-1) ?? null;
    if (at === null) continue;
    const clear = kept.every(
      label => Math.abs(valueY(label.at, domain) - valueY(at, domain)) >= LABEL_GAP
    );
    if (clear) kept.push({ id, at });
  }
  return kept;
};
