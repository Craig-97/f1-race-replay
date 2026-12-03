/* Whole numbers: the first value, then the difference from each value to the next */
export const deltaEncode = (values: number[]) => {
  const rounded = values.map(Math.round);
  return rounded.map((value, index) => (index === 0 ? value : value - rounded[index - 1]));
};

/* Undoes `deltaEncode` */
export const deltaDecode = (deltas: number[]) => {
  const values = new Float32Array(deltas.length);
  let total = 0;
  deltas.forEach((delta, index) => {
    total += delta;
    values[index] = total;
  });
  return values;
};

/*
 * A gap series (whole tenths, negative = laps down, null = unknown) as `deltaEncode` does it,
 * run by run: nulls stay null, and the value after one is written in full again
 */
export const deltaEncodeGaps = (values: (number | null)[]) =>
  values.map((value, index) => {
    const previous = values[index - 1] ?? null;
    return value === null || previous === null ? value : value - previous;
  });

/* Undoes `deltaEncodeGaps` */
export const deltaDecodeGaps = (deltas: (number | null)[]) => {
  let previous: number | null = null;
  return deltas.map(delta => {
    previous = delta === null || previous === null ? delta : previous + delta;
    return previous;
  });
};

/* Epoch ms → tenths of a second after `t0` (epoch ms) */
export const toTenths = (time: number, t0: number) => Math.round((time - t0) / 100);
