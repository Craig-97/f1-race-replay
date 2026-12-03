// @vitest-environment node
import { deltaDecode, deltaDecodeGaps, deltaEncode, deltaEncodeGaps, toTenths } from './encode';

describe('deltaEncode', () => {
  it('rounds to whole numbers and keeps the first value, then the differences', () => {
    expect(deltaEncode([-12.4, 10.4, 25.6, 25.6])).toEqual([-12, 22, 16, 0]);
    expect(deltaEncode([])).toEqual([]);
  });

  it('round-trips through deltaDecode to the rounded values', () => {
    const values = [0, 51.2, 103.9, 1000.49, 2999.5];

    expect([...deltaDecode(deltaEncode(values))]).toEqual(values.map(Math.round));
  });
});

describe('deltaEncodeGaps', () => {
  it('delta-encodes each run between nulls, starting every run in full', () => {
    expect(deltaEncodeGaps([null, 12, 15, 15, null, 30, -1, 40])).toEqual([
      null,
      12,
      3,
      0,
      null,
      30,
      -31,
      41
    ]);
    expect(deltaEncodeGaps([])).toEqual([]);
  });

  it('round-trips through deltaDecodeGaps, laps down included', () => {
    const values = [null, null, 0, 12, 8, -1, -1, -2, 35, null, 7];

    expect(deltaDecodeGaps(deltaEncodeGaps(values))).toEqual(values);
  });
});

describe('toTenths', () => {
  it('counts tenths of a second after t0, rounded', () => {
    expect(toTenths(10_049, 0)).toBe(100);
    expect(toTenths(10_051, 0)).toBe(101);
    expect(toTenths(900, 1000)).toBe(-1);
  });
});
