import { SessionResult } from '~/lib/openf1';
import { buildPractice } from './buildPractice';

const result = (fields: Partial<SessionResult>): SessionResult => ({
  sessionKey: 9688,
  driverNumber: 81,
  position: 1,
  laps: 16,
  points: 0,
  duration: 75.921,
  gapToLeader: 0,
  qualifyingTimes: null,
  dnf: false,
  dns: false,
  dsq: false,
  ...fields
});

describe('buildPractice', () => {
  // 2025 Australia Practice 3 (and Canada Practice 2): OpenF1 gives the leader's time to drivers
  // it places last, who finished no timed lap (their laps have no `lap_duration`)
  it('gives no time to a driver placed last with the leader’s own time', () => {
    const rows = buildPractice({
      results: [
        result({}),
        result({ driverNumber: 63, position: 2, laps: 17, duration: 75.96, gapToLeader: 0.039 }),
        result({ driverNumber: 87, position: 19, laps: 2 }),
        result({ driverNumber: 30, position: 20, laps: 2 })
      ],
      drivers: []
    });
    expect(rows.map(({ driverNumber, time }) => [driverNumber, time])).toEqual([
      [81, 75.921],
      [63, 75.96],
      [87, null],
      [30, null]
    ]);
  });

  it('keeps OpenF1’s order for drivers without a time', () => {
    const rows = buildPractice({
      results: [
        result({ driverNumber: 77, position: 7, duration: null, gapToLeader: null }),
        result({ driverNumber: 24, position: 6, duration: null, gapToLeader: null }),
        result({})
      ],
      drivers: []
    });
    expect(rows.map(({ driverNumber }) => driverNumber)).toEqual([81, 24, 77]);
  });
});
