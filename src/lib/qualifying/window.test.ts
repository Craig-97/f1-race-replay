import { Lap } from '~/lib/replay/inputs';
import { RawPart } from './parts';
import { qualifyingWindow } from './window';

const FLAG = 1_080_000;
const part: RawPart = {
  start: 0,
  runs: [{ from: 0, to: FLAG }],
  flag: FLAG,
  chequered: true,
  length: FLAG
};

const lap = (startTime: number): Lap => ({
  driverNumber: 1,
  lapNumber: 1,
  startTime,
  duration: 90,
  isPitOutLap: false,
  sectors: [null, null, null]
});

const settledWith = (...starts: number[]) =>
  qualifyingWindow([part], [lap(100_000), ...starts.map(lap)]).settled[0];

describe('qualifyingWindow', () => {
  it('ends a part when the last lap begun before the flag is over', () => {
    expect(settledWith(1_070_000)).toBe(1_160_000);
  });

  it('counts a lap begun in the flag’s own second, as race control’s times have no fractions', () => {
    expect(settledWith(1_070_000, FLAG + 200)).toBe(1_170_200);
    expect(settledWith(1_070_000, FLAG + 1500)).toBe(1_160_000);
  });
});
