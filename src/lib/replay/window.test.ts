// @vitest-environment node
import { MissingDataError } from '~/lib/errors';
import { replayWindow } from './window';
import { at, laps, positions } from '~/test/fixtures/replayRace';

describe('replayWindow with too little data', () => {
  it('throws MissingDataError without lap or position data to find lights out', () => {
    const find = () =>
      replayWindow({
        laps: laps.map(lap => ({ ...lap, startTime: null })),
        positions: positions.map(change => ({ ...change, time: at(-7200) })),
        sessionStart: at(-3600)
      });

    expect(find).toThrow(MissingDataError);
    expect(find).toThrow('no lap or position data to find lights out');
  });

  it('throws MissingDataError without a timed lap', () => {
    const find = () =>
      replayWindow({
        laps: laps.map(lap => ({ ...lap, duration: null })),
        positions,
        sessionStart: at(-3600)
      });

    expect(find).toThrow(MissingDataError);
    expect(find).toThrow('no timed laps');
  });
});
