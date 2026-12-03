// @vitest-environment node
import { buildOutline } from './outline';
import { projectSamples } from './project';
import { circle, drive, polygon } from '~/test/tracks';

describe('projectSamples', () => {
  const ring = circle(1000);
  const outline = buildOutline(drive(ring, { from: 0, to: 1000, speed: 50 }), {
    startTime: 0,
    duration: 20
  });

  it('places samples at their distance along the track, starting behind the line on the grid', () => {
    const samples = drive(ring, { from: -30, to: 400, speed: 50 });
    const progress = projectSamples(outline, samples);

    expect(progress[0].distance).toBeCloseTo(-30 * (outline.length / 1000), -0.5);
    progress.forEach((sample, index) => {
      const expected = (-30 + (sample.time / 1000) * 50) * (outline.length / 1000);
      expect(Math.abs(sample.distance - expected), `sample ${index}`).toBeLessThan(1.5);
    });
  });

  it('adds a lap length each time the car crosses the line', () => {
    const samples = drive(ring, { from: 10, to: 3010, speed: 50, every: 1 });
    const progress = projectSamples(outline, samples);

    expect(progress.at(-1)!.distance).toBeGreaterThan(3 * outline.length);
    expect(progress.at(-1)!.distance).toBeLessThan(3 * outline.length + 20);
    progress.slice(1).forEach((sample, index) => {
      expect(sample.distance).toBeGreaterThan(progress[index].distance);
    });
  });

  it('follows a car that rolls back over the line without adding a lap', () => {
    const forward = drive(ring, { from: -20, to: 20, speed: 10, every: 1 });
    const back = forward
      .toReversed()
      .slice(1)
      .map((sample, index) => ({ ...sample, time: 5000 + (index + 1) * 1000 }));
    const progress = projectSamples(outline, [...forward, ...back]);

    expect(progress.at(-1)!.distance).toBeCloseTo(-20, -0.5);
  });

  it('keeps to its own side of a hairpin when a sample sits nearer the other side', () => {
    // A 1 km straight out and back with the two sides 12 m apart
    const hairpin = polygon([
      [0, 0],
      [1000, 0],
      [1000, 12],
      [0, 12]
    ]);
    const lane = buildOutline(drive(hairpin, { from: 0, to: hairpin.length, speed: 20 }), {
      startTime: 0,
      duration: hairpin.length / 20
    });
    // On the way back, but 7 m off line towards the way out (5 m from it)
    const back = drive(hairpin, { from: 1100, to: 1500, speed: 50, every: 0.5, offset: [0, -7] });
    const start = drive(hairpin, { from: 1000, to: 1100, speed: 50, every: 0.5 });
    const progress = projectSamples(lane, [...start, ...back]);
    const scale = lane.length / hairpin.length;

    progress.slice(start.length).forEach((sample, index) => {
      expect(Math.abs(sample.distance - (1100 + index * 25) * scale)).toBeLessThan(10);
    });
  });
});
