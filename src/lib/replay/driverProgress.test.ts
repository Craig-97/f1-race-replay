// @vitest-environment node
import { driverProgress } from './driverProgress';
import { at, lapsOf, outline, resultOf, samplesOf, window } from '~/test/fixtures/replayRace';

const progressOf = (driver: number, samples = samplesOf(driver)) =>
  driverProgress({
    outline,
    samples,
    laps: lapsOf(driver),
    result: resultOf(driver),
    window,
    redFlags: []
  });

/* The series' distance `seconds` after lights out (it starts at t0, once a second) */
const distanceAt = (series: number[], seconds: number) => {
  const index = (at(seconds) - window.t0) / 1000;
  const low = Math.floor(index);
  return series[low] + (series[low + 1] - series[low]) * (index - low);
};

/* How far each lap start from lap 2 is from the line (AC16) */
const lapStartErrors = (driver: number, series: number[]) =>
  lapsOf(driver)
    .slice(1)
    .map(lap =>
      Math.abs(
        distanceAt(series, (lap.startTime! - at(0)) / 1000) - (lap.lapNumber - 1) * outline.length
      )
    );

// Car 1 covers 50 m/s from 10 m behind the line
const car1Truth = (seconds: number) => -10 + 50 * Math.max(0, seconds);

describe('driverProgress', () => {
  it('puts every car within 50 m of the line at each lap start (AC16)', () => {
    for (const driver of [1, 2, 3]) {
      const errors = lapStartErrors(driver, progressOf(driver).series);
      expect(Math.max(...errors), `car ${driver}`).toBeLessThan(50);
    }
  });

  it('starts on the grid, once a second from t0', () => {
    const { series } = progressOf(1);

    expect(series).toHaveLength((window.end - window.t0) / 1000 + 1);
    expect(series[0]).toBeCloseTo(-10, -1);
    expect(distanceAt(series, 30)).toBeCloseTo(car1Truth(30), -2);
  });

  it('ends a retired car where it stopped, and runs a finisher to the end', () => {
    const retired = progressOf(2).series;
    const finisher = progressOf(3).series;

    // Car 2 stops 1,530 m in, 34.7 s after lights out (44.7 s after t0)
    expect(retired).toHaveLength(45);
    expect(retired.at(-1)).toBeCloseTo(1530, -2);
    expect(finisher).toHaveLength(progressOf(1).series.length);
    expect(finisher.at(-1)).toBeGreaterThan(2 * outline.length);
  });

  it('follows the lap timing through a gap in the location data', () => {
    const gappy = samplesOf(1).filter(sample => sample.time < at(22) || sample.time > at(48));
    const { series } = progressOf(1, gappy);

    expect(Math.max(...lapStartErrors(1, series))).toBeLessThan(50);
    expect(distanceAt(series, 35)).toBeCloseTo(car1Truth(35), -2);
  });

  it('follows the lap timing alone for a car with no location data', () => {
    const { series, positionRate } = progressOf(1, []);

    // Within the once-a-second sampling (the car stops dead at the flag)
    expect(Math.max(...lapStartErrors(1, series))).toBeLessThan(10);
    expect(distanceAt(series, 0)).toBe(0);
    expect(positionRate).toBe(0);
  });

  it('keeps coarse data (one position every 8 s) on the right lap', () => {
    const coarse = samplesOf(1).filter((_, index) => index % 30 === 0);
    const { series } = progressOf(1, coarse);

    expect(Math.max(...lapStartErrors(1, series))).toBeLessThan(50);
    expect(distanceAt(series, 50)).toBeCloseTo(car1Truth(50), -2);
  });

  it('drops a position too far ahead to be real', () => {
    // Just before car 1's lap 3 starts (40.2 s), one position 300 m ahead (6 s later)
    const samples = samplesOf(1);
    const index = samples.findIndex(sample => sample.time >= at(39));
    const { x, y } = samples[index + 22];
    const glitchy = samples.with(index, { ...samples[index], x, y });
    const { series } = progressOf(1, glitchy);

    expect(Math.max(...lapStartErrors(1, series))).toBeLessThan(50);
    expect(distanceAt(series, 39)).toBeCloseTo(car1Truth(39), -2);
  });

  it('falls back to the lap timing where the location disagrees with it', () => {
    // Positions 8 s late: 400 m behind where the lap timing puts the car
    const late = samplesOf(1).map(sample => ({ ...sample, time: sample.time + 8000 }));
    const { series, lapStarts, roughLapStarts } = progressOf(1, late);

    expect(Math.max(...lapStartErrors(1, series))).toBeLessThan(50);
    // Reported for the race's position quality
    expect(lapStarts).toBe(3);
    expect(roughLapStarts).toBeGreaterThan(0);
    expect(progressOf(1).roughLapStarts).toBe(0);
  });

  it('measures fresh positions a second, which stale (repeated) positions lower', () => {
    // Each position sent four times over
    const fresh = samplesOf(1);
    const stale = fresh.map((sample, index) => {
      const { x, y } = fresh[index - (index % 4)];
      return { ...sample, x, y };
    });

    expect(progressOf(1).positionRate).toBeCloseTo(3.7, 0);
    expect(progressOf(1, stale).positionRate).toBeLessThan(1);
  });
});
