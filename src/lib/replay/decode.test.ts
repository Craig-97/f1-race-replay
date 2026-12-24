// @vitest-environment node
import { buildReplayTimeline } from './build';
import { decodeTimeline } from './decode';
import { driverProgress } from './driverProgress';
import { deltaDecodeGaps } from './encode';
import {
  drivers,
  GMT_OFFSET,
  intervals,
  lapsOf,
  laps,
  outline,
  overtakes,
  pits,
  positions,
  raceControl,
  radio,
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
      radio,
      overtakes,
      gmtOffset: GMT_OFFSET,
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
        own.map(pit => [
          Number(driver),
          tenths(pit.to),
          tenths(pit.to - pit.from),
          pit.stopped && tenths(pit.stopped)
        ])
      )
    ).toEqual(encoded.pits);
    expect(
      decoded.trackStatus.map(({ from, to, kind }) => [tenths(from), tenths(to), kind])
    ).toEqual(encoded.trackStatus);
    expect(decoded.radio.map(clip => [tenths(clip.time), clip.driver, clip.url])).toEqual(
      encoded.radio
    );
    expect(decoded.raceControl.map(({ time, message }) => [tenths(time), message])).toEqual(
      encoded.raceControl
    );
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
    expect(decoded.pits[3]).toEqual([{ from: 45, to: 55, stopped: 2.3 }]);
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
    expect(decoded.driverLaps[1]).toEqual([]);
  });

  it('decodes the weather into seconds and real units', () => {
    expect(decodeTimeline(sampleTimeline).weather).toEqual([
      {
        time: 0,
        air: 22.1,
        track: 27.4,
        humidity: 86,
        windSpeed: 1.4,
        windDirection: 225,
        raining: false
      },
      {
        time: 60,
        air: 22,
        track: 27.2,
        humidity: 88,
        windSpeed: 1.2,
        windDirection: 200,
        raining: true
      }
    ]);
  });
});

describe('decodeTimeline: laps and sectors', () => {
  const decoded = decodeTimeline(sampleTimeline);
  const lap = (driver: number, number: number) => decoded.driverLaps[driver][number - 1];

  it('gives each lap its sectors in seconds, the sum of them as its time, and their ends', () => {
    expect(lap(1, 2)).toMatchObject({
      lap: 2,
      start: 40,
      sectors: [9, 12.5, 8.5],
      sectorEnds: [49, 61.5, 70],
      time: 30,
      pitted: false
    });
  });

  it('ends the last lap at its start plus its time, and never ends a lap without either', () => {
    expect(lap(1, 3)).toMatchObject({ sectorEnds: [73, 77, 80], time: 10 });
    // Car 2 retired 8 s into lap 2, after S1
    expect(lap(2, 2)).toMatchObject({
      sectors: [6, null, null],
      sectorEnds: [48, null, null],
      time: null
    });
  });

  it('takes a listed lap time over the sum, and leaves sector ends after a missing S1 unknown', () => {
    expect(lap(4, 1)).toMatchObject({
      sectors: [null, 15, 13],
      sectorEnds: [null, null, 50],
      time: 40
    });
  });

  it('marks a lap during which the car entered the pit lane', () => {
    // Car 3 is in the lane from 45 s, the start of its lap 2
    expect(decoded.driverLaps[3].map(own => own.pitted)).toEqual([false, true, false]);
  });

  it('lists every known sector end in time order, each lap pointing at its own', () => {
    const events = decoded.sectorEvents;

    expect(events).toHaveLength(23);
    expect(events.slice(0, 4)).toEqual([
      { time: 20, driver: 1, lap: 1, sector: 0 },
      { time: 20.5, driver: 2, lap: 1, sector: 0 },
      { time: 21, driver: 3, lap: 1, sector: 0 },
      { time: 32, driver: 1, lap: 1, sector: 1 }
    ]);
    // Ties by driver: car 1 completes lap 2 and car 3 ends S2 of its lap 2 at 70 s
    expect(events.filter(event => event.time === 70).map(event => event.driver)).toEqual([1, 3]);
    expect(events.map(event => event.time)).toEqual(events.map(event => event.time).toSorted());
    Object.values(decoded.driverLaps)
      .flat()
      .forEach(own =>
        own.events.forEach((index, sector) => {
          if (index === null) return expect(own.sectorEnds[sector]).toBeNull();
          expect(events[index]).toMatchObject({ time: own.sectorEnds[sector], lap: own.lap });
        })
      );
  });

  it('keeps running bests: a sector from its end, a missing end’s sector and the lap time at the line', () => {
    const at = (time: number) => decoded.sectorEvents.findLastIndex(event => event.time <= time);
    const bests = (time: number) => ({
      sectors: decoded.bestSector.map(list => list[at(time)]),
      lap: decoded.bestLap[at(time)]
    });

    expect(bests(20)).toEqual({ sectors: [10, Infinity, Infinity], lap: Infinity });
    expect(bests(40)).toEqual({ sectors: [10, 12, 8], lap: 30 });
    // Car 2's S1 of 6 s on lap 2
    expect(bests(48)).toEqual({ sectors: [6, 12, 8], lap: 30 });
    // Car 1's 10 s last lap
    expect(bests(80)).toEqual({ sectors: [3, 4, 3], lap: 10 });
  });
});
