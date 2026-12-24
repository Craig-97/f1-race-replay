// @vitest-environment node
import { z } from 'zod';
import championshipDrivers from './fixtures/championship_drivers.json';
import championshipTeams from './fixtures/championship_teams.json';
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
import weather from './fixtures/weather.json';
import { ENDPOINT_SCHEMAS, Endpoint } from './schemas';

/* Fixtures are rows trimmed from real responses (2025 Abu Dhabi unless noted) */
const parse = <E extends Endpoint>(endpoint: E, rows: unknown) =>
  z.array(ENDPOINT_SCHEMAS[endpoint]).parse(rows);

describe('OpenF1 schemas', () => {
  it('parses sessions, including a negative UTC offset and a cancelled race', () => {
    const [miami, abuDhabi, bahrain2026] = parse('sessions', sessions);

    expect(abuDhabi).toEqual({
      sessionKey: 9839,
      sessionName: 'Race',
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

  it('parses a driver without a broadcast name, and leaves it out', () => {
    const { broadcast_name: _, ...rest } = drivers[0];
    const [driver] = parse('drivers', [rest]);

    expect(driver.code).toBe('VER');
    expect(driver).not.toHaveProperty('broadcastName');
  });

  it('parses a driver whose broadcast name is null', () => {
    const [driver] = parse('drivers', [{ ...drivers[0], broadcast_name: null }]);

    expect(driver.code).toBe('VER');
    expect(driver).not.toHaveProperty('broadcastName');
  });

  it('parses laps, including a lap with no start time or duration', () => {
    const rows = parse('laps', laps);

    expect(rows[0]).toEqual({
      driverNumber: 1,
      lapNumber: 1,
      startTime: Date.parse('2025-12-07T13:03:27.584Z'),
      duration: 91.994,
      sectors: [21.142, 38.489, 32.363],
      isPitOutLap: false
    });
    expect(rows[3]).toMatchObject({ startTime: null, duration: null, isPitOutLap: false });
  });

  it('keeps a missing or null sector time as null', () => {
    const { duration_sector_1: _, ...partial } = laps[0];
    const [lap] = parse('laps', [{ ...partial, duration_sector_3: null }]);

    expect(lap.sectors).toEqual([null, 38.489, null]);
  });

  it('parses a lap without speeds, and leaves them out', () => {
    const { i1_speed: _, i2_speed: __, st_speed: ___, ...rest } = laps[0];
    const [lap] = parse('laps', [rest]);

    expect(lap.duration).toBe(91.994);
    expect(lap).not.toHaveProperty('speeds');
  });

  it('parses location samples', () => {
    expect(parse('location', location)[0]).toEqual({
      time: Date.parse('2025-12-07T13:03:27.154Z'),
      driverNumber: 1,
      x: 1525,
      y: 2190
    });
  });

  it('parses a location sample without a height', () => {
    const { z: _, ...rest } = location[0];

    expect(parse('location', [rest])[0]).toEqual({
      time: Date.parse('2025-12-07T13:03:27.154Z'),
      driverNumber: 1,
      x: 1525,
      y: 2190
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

  it('parses stints with lower-case compounds and the tyre age, null where OpenF1 has none', () => {
    expect(parse('stints', stints)[0]).toEqual({
      driverNumber: 55,
      stintNumber: 1,
      lapStart: 1,
      lapEnd: 18,
      compound: 'medium',
      tyreAgeAtStart: 0
    });
    const { tyre_age_at_start: _, ...noAge } = stints[1];
    expect(
      parse('stints', [noAge, { ...stints[2], tyre_age_at_start: null }]).map(s => s.tyreAgeAtStart)
    ).toEqual([null, null]);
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
      laneDuration: 21.6,
      stopDuration: null
    });
    // 2023 Singapore: no lane or pit duration
    expect(empty.laneDuration).toBeNull();
  });

  it("parses a qualifying result's three times and gaps, some of them missing", () => {
    const row = {
      session_key: 11432,
      position: 13,
      driver_number: 43,
      number_of_laps: 12,
      dnf: false,
      dns: false,
      dsq: false
    };
    const [result] = parse('session_result', [
      { ...row, duration: [85.738, 85.32, null], gap_to_leader: [1.194, 1.21, null] }
    ]);

    expect(result).toMatchObject({
      duration: null,
      qualifyingTimes: [85.738, 85.32, null],
      gapToLeader: null
    });
  });

  it.each([
    ['https://media.formula1.com/content/dam/verstappen.png.transform/1col/image.png', '6col'],
    ['https://www.formula1.com/content/dam/verstappen.png.transform/1col/image.png', '6col']
  ])('asks for the large size of the headshot %s', (url, size) => {
    const [driver] = parse('drivers', [{ ...drivers[0], headshot_url: url }]);
    expect(driver.photo).toBe(url.replace('1col', size));
  });

  it.each([[null], [undefined], ['https://example.com/a.png.transform/1col/image.png']])(
    'has no photo for the headshot %s',
    url => {
      const [driver] = parse('drivers', [{ ...drivers[0], headshot_url: url }]);
      expect(driver.photo).toBeNull();
    }
  );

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

  it('parses weather readings, wet and dry, without the pressure', () => {
    // 2024 São Paulo: rain, then one dry minute at 16:54 UTC mid-shower
    const rows = parse('weather', weather);

    expect(rows[0]).toEqual({
      time: Date.parse('2024-11-03T16:52:26.114Z'),
      airTemperature: 20.5,
      trackTemperature: 25.2,
      humidity: 90,
      windSpeed: 0.7,
      windDirection: 0,
      raining: true
    });
    expect(rows.map(w => w.raining)).toEqual([true, true, false, true]);
  });

  it('rejects a weather reading with a missing figure (the client then skips it)', () => {
    const { air_temperature: _, ...noAir } = weather[0];

    expect(() => parse('weather', [noAir])).toThrow();
    expect(() => parse('weather', [{ ...weather[0], wind_speed: null }])).toThrow();
  });

  it("parses the drivers' championship for each points session", () => {
    const rows = parse('championship_drivers', championshipDrivers);

    // 2024 São Paulo race: Gasly from P16 on 11 points to P12 on 26
    expect(rows.find(s => s.sessionKey === 9636 && s.driverNumber === 10)).toEqual({
      meetingKey: 1249,
      sessionKey: 9636,
      driverNumber: 10,
      positionStart: 16,
      positionCurrent: 12,
      pointsStart: 11,
      pointsCurrent: 26
    });
    // A sprint weekend has rows for the sprint and the race
    expect(new Set(rows.filter(s => s.meetingKey === 1249).map(s => s.sessionKey))).toEqual(
      new Set([9635, 9636])
    );
    // 2023 Bahrain (round 1): no position before the race
    expect(rows.find(s => s.meetingKey === 1141)).toMatchObject({
      positionStart: null,
      pointsStart: 0
    });
  });

  it("parses the constructors' championship", () => {
    expect(
      parse('championship_teams', championshipTeams).find(
        s => s.sessionKey === 9636 && s.teamName === 'Alpine'
      )
    ).toEqual({
      meetingKey: 1249,
      sessionKey: 9636,
      teamName: 'Alpine',
      positionStart: 9,
      positionCurrent: 6,
      pointsStart: 16,
      pointsCurrent: 49
    });
  });

  it('keeps missing standings positions and points as null, and allows half points', () => {
    const { position_current: _, points_current: __, ...partial } = championshipTeams[0];

    expect(
      parse('championship_teams', [partial, { ...championshipTeams[0], points_current: 0.5 }])
    ).toMatchObject([
      { positionCurrent: null, pointsCurrent: null },
      { positionCurrent: 6, pointsCurrent: 0.5 }
    ]);
  });

  it('rejects timestamps without a UTC offset', () => {
    expect(() =>
      parse('position', [{ date: '2025-12-07T12:05:19', driver_number: 1, position: 1 }])
    ).toThrow();
  });

  it('reads the text OpenF1 gives for a qualifying with no time as no place', () => {
    const [row] = parse('session_result', [{ ...sessionResult[0], position: 'RT' }]);
    expect(row.position).toBeNull();
  });
});
