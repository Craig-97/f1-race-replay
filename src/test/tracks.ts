/* Synthetic tracks for geometry tests. Shapes are in metres; samples come out like OpenF1's. */

type Point = [number, number];

/* A closed shape: the point `s` metres along it (wrapping), and its length */
export interface Shape {
  length: number;
  at: (s: number) => Point;
}

/* A circle of the given length, driven anticlockwise from its rightmost point */
export const circle = (length: number): Shape => {
  const radius = length / (2 * Math.PI);
  return {
    length,
    at: s => [radius * Math.cos(s / radius), radius * Math.sin(s / radius)]
  };
};

/* A closed polygon through `corners`, driven in order */
export const polygon = (corners: Point[]): Shape => {
  const sides = corners.map((a, index) => {
    const b = corners[(index + 1) % corners.length];
    return { a, b, length: Math.hypot(b[0] - a[0], b[1] - a[1]) };
  });
  const length = sides.reduce((sum, side) => sum + side.length, 0);
  return {
    length,
    at: s => {
      let rest = ((s % length) + length) % length;
      for (const side of sides) {
        if (rest <= side.length) {
          const t = rest / side.length;
          return [side.a[0] + t * (side.b[0] - side.a[0]), side.a[1] + t * (side.b[1] - side.a[1])];
        }
        rest -= side.length;
      }
      return sides[0].a;
    }
  };
};

/*
 * Location samples (epoch ms, decimetres) of a car driving `shape` at constant speed, from
 * distance `from` to `to`, one every `every` seconds starting at `startTime`
 */
export const drive = (
  shape: Shape,
  {
    from,
    to,
    speed,
    every = 0.25,
    startTime = 0,
    offset = [0, 0] as Point
  }: {
    from: number;
    to: number;
    speed: number;
    every?: number;
    startTime?: number;
    offset?: Point;
  }
) => {
  const samples = [];
  for (let s = from; s <= to; s += speed * every) {
    const [x, y] = shape.at(s);
    samples.push({
      time: startTime + ((s - from) / speed) * 1000,
      x: Math.round((x + offset[0]) * 10),
      y: Math.round((y + offset[1]) * 10)
    });
  }
  return samples;
};
