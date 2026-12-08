// @vitest-environment node
import { buildReplayTimeline } from './build';
import { decodeTimeline } from './decode';
import { driverProgress } from './driverProgress';
import { deltaDecodeGaps } from './encode';
import {
  drivers,
  intervals,
  lapsOf,
  laps,
  outline,
  pits,
  positions,
  raceControl,
  resultOf,
  results,
  samplesOf,
  stints,
  weather,
  window
} from '~/test/fixtures/replayRace';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

describe('decodeTimeline', () => {
  it('round-trips the builder output for the fixture race', () => {
    const { frame: _frame, ...track } = outline;
    const progress = Object.fromEntries(
      [1, 2, 3].map(driver => [
        driver,
        driverProgress({
          outline,
          samples: samplesOf(driver),
          laps: lapsOf(driver),
          result: resultOf(driver),
          window,
          redFlags: []
        }).series
      ])
    );
    const encoded = buildReplayTimeline({
      sessionKey: 1,
      window,
      track,
      drivers,
      laps,
      positions,
      intervals,
      stints,
      pits,
      raceControl,
      results,
      weather,
      progress,
      positionQuality: 'good'
    });
    const decoded = decodeTimeline(encoded);
    const tenths = (seconds: number) => Math.round(seconds * 10);

    [1, 2, 3].forEach(driver => {
      expect(decoded.progress[driver]).toBeInstanceOf(Float32Array);
      expect([...decoded.progress[driver]]).toEqual(
        // `+ 0` turns -0 into 0, as decoding does
        progress[driver].map(value => Math.round(value) + 0)
      );
      expect(decoded.laps[driver].map(tenths)).toEqual(encoded.laps[driver]);
      expect(decoded.gaps[driver]).toEqual(deltaDecodeGaps(encoded.gaps.values[driver]));
      expect(decoded.intervals[driver]).toEqual(deltaDecodeGaps(encoded.gaps.intervals[driver]));
    });
    const decodedEvents = Object.entries(decoded.positions).flatMap(([driver, own]) =>
      own.times.map((time, index) => [tenths(time), Number(driver), own.positions[index]])
    );
    expect(decodedEvents.toSorted((a, b) => a[0] - b[0] || a[1] - b[1])).toEqual(
      encoded.positions.toSorted((a, b) => a[0] - b[0] || a[1] - b[1])
    );
    expect(
      Object.entries(decoded.stints).flatMap(([driver, own]) =>
        own.map(stint => [
          Number(driver),
          stint.firstLap,
          stint.lastLap,
          stint.compound,
          stint.tyreAgeAtStart
        ])
      )
    ).toEqual(encoded.stints);
    expect(
      Object.entries(decoded.pits).flatMap(([driver, own]) =>
        own.map(pit => [Number(driver), tenths(pit.to), tenths(pit.to - pit.from)])
      )
    ).toEqual(encoded.pits);
    expect(
      decoded.trackStatus.map(({ from, to, kind }) => [tenths(from), tenths(to), kind])
    ).toEqual(encoded.trackStatus);
    expect(tenths(decoded.chequered)).toBe(encoded.chequered);
    expect(decoded.gapStep).toBe(4);
    expect(decoded.drivers.map(driver => driver.surname)).toEqual(['Alpha', 'De Bravo', 'Charlie']);
    expect(decoded).toMatchObject({
      sessionKey: encoded.sessionKey,
      t0: encoded.t0,
      duration: encoded.duration,
      lightsOut: encoded.lightsOut,
      totalLaps: encoded.totalLaps,
      track: encoded.track,
      drivers: encoded.drivers,
      classification: encoded.classification
    });
  });

  it('converts times to seconds and groups events by car', () => {
    const decoded = decodeTimeline(sampleTimeline);

    expect(decoded.laps[3]).toEqual([10, 45, 80]);
    expect(decoded.positions[2]).toEqual({ times: [0, 30.5], positions: [2, 3] });
    // The stored time is the pit exit, so the lane (10 s) runs up to it
    expect(decoded.pits[3]).toEqual([{ from: 45, to: 55 }]);
    expect(decoded.pits[1]).toEqual([]);
    expect(decoded.stints[3].map(stint => stint.compound)).toEqual(['soft', 'hard']);
    expect(decoded.trackStatus).toEqual([{ from: 20, to: 30, kind: 'sc' }]);
    expect(decoded.chequered).toBe(80);
  });

  it("takes each lap's leader start as the first car to start it", () => {
    expect(decodeTimeline(sampleTimeline).leaderLaps).toEqual([10, 40, 70]);
  });

  it('gives a car missing from the payload empty series', () => {
    const decoded = decodeTimeline({ ...sampleTimeline, progress: {}, laps: {} });

    expect(decoded.progress[1]).toHaveLength(0);
    expect(decoded.laps[1]).toEqual([]);
    expect(decoded.leaderLaps).toEqual([]);
  });
});
