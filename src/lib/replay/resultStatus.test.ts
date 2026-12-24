// @vitest-environment node
import { SessionResult } from './inputs';
import { resultStatus } from './resultStatus';

const result = (flags: Partial<Pick<SessionResult, 'dnf' | 'dns' | 'dsq'>>): SessionResult => ({
  sessionKey: 9839,
  position: null,
  driverNumber: 1,
  laps: 0,
  points: 0,
  dnf: false,
  dns: false,
  dsq: false,
  duration: null,
  qualifyingTimes: null,
  gapToLeader: null,
  ...flags
});

describe('resultStatus', () => {
  it('is finished with no flag set', () => {
    expect(resultStatus(result({}))).toBe('finished');
  });

  it('reads each flag', () => {
    expect(resultStatus(result({ dnf: true }))).toBe('dnf');
    expect(resultStatus(result({ dns: true }))).toBe('dns');
    expect(resultStatus(result({ dsq: true }))).toBe('dsq');
  });

  it('puts a disqualification first, then a non-start', () => {
    expect(resultStatus(result({ dnf: true, dsq: true }))).toBe('dsq');
    expect(resultStatus(result({ dnf: true, dns: true }))).toBe('dns');
  });
});
