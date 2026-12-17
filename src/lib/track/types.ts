/* An OpenF1 location sample: epoch ms and decimetres (matches `LocationSample` from openf1) */
export interface LocationPoint {
  time: number;
  x: number;
  y: number;
}

/* What the browser gets to draw a track and place cars on it */
export interface TrackShape {
  /* Lap length in metres along the outline */
  length: number;
  /* Metres between outline points: 5, or 20 in the landing page's excerpt */
  step: number;
  /*
   * Outline points as [x0, y0, x1, y1, …] in viewBox units, one every `step` metres from the
   * timing line in the direction of travel. The last point is `length % step` (or `step`)
   * metres before the first.
   */
  points: number[];
  /* Simplified SVG path of the outline (≤ 300 points), closed */
  path: string;
  /* [0, 0, 1000, height] */
  viewBox: [number, number, number, number];
  /* Direction of travel at the timing line in degrees, SVG axes (0 = right, 90 = down) */
  startAngle: number;
  /* Which way north points on the drawn map in degrees, SVG axes like `startAngle` */
  north: number;
}

/* A circuit's outline for cards and the race hero (from src/data/circuits.json) */
export interface CircuitOutline {
  /* "Yas Marina Circuit" */
  name: string;
  /* Closed SVG path, whole viewBox units */
  path: string;
  /* [0, 0, 1000, height] */
  viewBox: [number, number, number, number];
  /* The timing line, where the start/finish tick goes */
  start: [number, number];
  /* Direction of travel at the line in degrees, SVG axes; the tick is drawn across it */
  startAngle: number;
}

/* How OpenF1 coordinates map onto the outline's viewBox */
export interface TrackFrame {
  cos: number;
  sin: number;
  minX: number;
  minY: number;
  scale: number;
  padding: number;
}

/* A track shape plus the frame needed to place more samples on it (server only) */
export interface Outline extends TrackShape {
  frame: TrackFrame;
}

/* Where a car is along the track: cumulative metres from the timing line at `time` (epoch ms) */
export interface Progress {
  time: number;
  distance: number;
}
