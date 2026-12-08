// @vitest-environment node
import { openf1Fetch } from './client';
import { getDrivers, getDriverStandings, getTeamStandings, getWeather } from './getters';

vi.mock('./client', () => ({ openf1Fetch: vi.fn(() => Promise.resolve([])) }));

const requested = () => vi.mocked(openf1Fetch).mock.calls;

describe('OpenF1 getters', () => {
  beforeEach(() => vi.mocked(openf1Fetch).mockClear());

  it("asks for a session's drivers", async () => {
    await getDrivers({ sessionKey: [9636, 9635] });

    expect(requested()).toEqual([['drivers', { session_key: [9636, 9635] }]]);
  });

  it('asks for drivers by number across a range of meetings', async () => {
    await getDrivers({ driverNumber: [2, 3], meetingKey: { gte: 1229, lt: 1249 } });

    expect(requested()).toEqual([
      ['drivers', { driver_number: [2, 3], meeting_key: { gte: 1229, lt: 1249 } }]
    ]);
  });

  it('asks for both meetings of the standings in one request each', async () => {
    await getDriverStandings({ meetingKey: [1248, 1249] });
    await getTeamStandings({ meetingKey: [1248, 1249] });

    expect(requested()).toEqual([
      ['championship_drivers', { meeting_key: [1248, 1249] }],
      ['championship_teams', { meeting_key: [1248, 1249] }]
    ]);
  });

  it("asks for a session's weather in one request", async () => {
    await getWeather({ sessionKey: 9636 });

    expect(requested()).toEqual([['weather', { session_key: 9636 }]]);
  });
});
