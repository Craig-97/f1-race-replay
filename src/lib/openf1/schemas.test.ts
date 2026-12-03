// @vitest-environment node
import { z } from 'zod';
import drivers from './fixtures/drivers.json';
import intervals from './fixtures/intervals.json';
import laps from './fixtures/laps.json';
import location from './fixtures/location.json';
import meetings from './fixtures/meetings.json';
import pit from './fixtures/pit.json';
import position from './fixtures/position.json';
import raceControl from './fixtures/race_control.json';
import sessionResult from './fixtures/session_result.json';
import sessions from './fixtures/sessions.json';
import stints from './fixtures/stints.json';
import { ENDPOINT_SCHEMAS, Endpoint } from './schemas';

/* Fixtures are rows trimmed from real responses (2025 Abu Dhabi unless noted) */
const parse = <E extends Endpoint>(endpoint: E, rows: unknown) =>
  z.array(ENDPOINT_SCHEMAS[endpoint]).parse(rows);

describe('OpenF1 schemas', () => {
  it('parses sessions, including a negative UTC offset and a cancelled race', () => {
    const [miami, abuDhabi, bahrain2026] = parse('sessions', sessions);

    expect(abuDhabi).toEqual({
      sessionKey: 9839,
      meetingKey: 1276,
      circuitKey: 70,
      circuitShortName: 'Yas Marina Circuit',
      countryName: 'United Arab Emirates',
      countryCode: 'UAE',
      location: 'Yas Island',
      startTime: Date.parse('2025-12-07T13:00:00Z'),
      endTime: Date.parse('2025-12-07T15:00:00Z'),
      gmtOffset: '04:00:00',
      isCancelled: false
    });
    expect(miami.gmtOffset).toBe('-04:00:00');
    expect(bahrain2026.isCancelled).toBe(true);
  });

  it('parses meetings', () => {
    expect(parse('meetings', meetings).map(m => m.meetingName)).toEqual([
      'Pre-Season Testing',
      'Abu Dhabi Grand Prix'
    ]);
  });

  it('parses session results with numeric, lapped and null gaps', () => {
    const [winner, second, lapped, retired] = parse('session_result', sessionResult);

    expect(winner).toMatchObject({ position: 1, driverNumber: 1, laps: 58, points: 25 });
    expect(winner.duration).toBe(5167.469);
    expect(second.gapToLeader).toBe(12.594);
    expect(lapped).toMatchObject({ position: 17, gapToLeader: { laps: 1 }, duration: null });
    // 2023 Australia: a retirement with no classified position
    expect(retired).toMatchObject({ position: null, dnf: true, gapToLeader: null });
  });

  it('parses drivers and normalises team colours, keeping a null colour as null', () => {
    const [verstappen, , missingColour] = parse('drivers', drivers);

    expect(verstappen).toMatchObject({
      driverNumber: 1,
      code: 'VER',
      fullName: 'Max VERSTAPPEN',
      lastName: 'Verstappen',
      teamName: 'Red Bull Racing',
      teamColour: '#4781D7'
    });
    expect(missingColour.teamColour).toBeNull();
  });

  it('parses laps, including a lap with no start time or duration', () => {
    const rows = parse('laps', laps);

    expect(rows[0]).toEqual({
      driverNumber: 1,
      lapNumber: 1,
      startTime: Date.parse('2025-12-07T13:03:27.584Z'),
      duration: 91.994,
      isPitOutLap: false
    });
    expect(rows[3]).toMatchObject({ startTime: null, duration: null, isPitOutLap: false });
  });

  it('parses location samples', () => {
    expect(parse('location', location)[0]).toEqual({
      time: Date.parse('2025-12-07T13:03:27.154Z'),
      driverNumber: 1,
      x: 1525,
      y: 2190,
      z: -240
    });
  });

  it('parses position changes', () => {
    expect(parse('position', position)[0]).toEqual({
      time: Date.parse('2025-12-07T12:05:19.767Z'),
      driverNumber: 1,
      position: 1
    });
  });

  it('parses intervals with numeric, null and "+1 LAP" values', () => {
    const [leader, close, unknown, lapped] = parse('intervals', intervals);

    expect(leader).toMatchObject({ gapToLeader: 0, interval: 0 });
    expect(close).toMatchObject({ gapToLeader: 0.481, interval: 0.261 });
    expect(unknown).toMatchObject({ gapToLeader: null, interval: null });
    expect(lapped).toMatchObject({ driverNumber: 43, gapToLeader: { laps: 1 }, interval: 7.072 });
  });

  it('reads "+n LAPS" and rejects other gap strings', () => {
    const row = { date: '2025-12-07T14:20:00+00:00', driver_number: 43, interval: null };

    expect(parse('intervals', [{ ...row, gap_to_leader: '+2 LAPS' }])[0].gapToLeader).toEqual({
      laps: 2
    });
    expect(() => parse('intervals', [{ ...row, gap_to_leader: 'DNF' }])).toThrow();
  });

  it('parses stints with lower-case compounds', () => {
    expect(parse('stints', stints)[0]).toEqual({
      driverNumber: 55,
      stintNumber: 1,
      lapStart: 1,
      lapEnd: 18,
      compound: 'medium'
    });
    expect(
      parse('stints', [
        { ...stints[0], compound: 'TEST_UNKNOWN' },
        { ...stints[0], compound: null }
      ])
    ).toMatchObject([{ compound: 'unknown' }, { compound: 'unknown' }]);
  });

  it('parses pit stops, with a null lane time where OpenF1 has none', () => {
    const [first, , empty] = parse('pit', pit);

    expect(first).toEqual({
      time: Date.parse('2025-12-07T13:14:35.391Z'),
      driverNumber: 27,
      lapNumber: 7,
      laneDuration: 21.6
    });
    // 2023 Singapore: no lane or pit duration
    expect(empty.laneDuration).toBeNull();
  });

  it('parses race control messages', () => {
    const rows = parse('race_control', raceControl);

    expect(rows[0]).toEqual({
      time: Date.parse('2025-12-07T12:20:00Z'),
      category: 'Flag',
      flag: 'GREEN',
      scope: 'Track',
      message: 'GREEN LIGHT - PIT EXIT OPEN',
      lapNumber: 1,
      driverNumber: null
    });
    // 2025 Mexico City VSC
    expect(rows.filter(m => m.category === 'SafetyCar').map(m => m.message)).toEqual([
      'VIRTUAL SAFETY CAR DEPLOYED',
      'VIRTUAL SAFETY CAR ENDING'
    ]);
    expect(rows.at(-1)).toMatchObject({ flag: 'CHEQUERED', scope: 'Track' });
  });

  it('rejects timestamps without a UTC offset', () => {
    expect(() =>
      parse('position', [{ date: '2025-12-07T12:05:19', driver_number: 1, position: 1 }])
    ).toThrow();
  });
});
