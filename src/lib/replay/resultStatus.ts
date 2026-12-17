import { SessionResult } from './inputs';
import { FinishStatus } from './types';

/* How a car's race ended, from its session_result row */
export const resultStatus = (result: SessionResult): FinishStatus => {
  if (result.dsq) return 'dsq';
  if (result.dns) return 'dns';
  if (result.dnf) return 'dnf';
  return 'finished';
};
