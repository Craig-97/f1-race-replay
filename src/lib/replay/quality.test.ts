// @vitest-environment node
import { positionQuality } from './quality';

const fresh = { positionRate: 3.8, lapStarts: 56, roughLapStarts: 0 };

describe('positionQuality', () => {
  it('is good with fresh data, a rough lap start or two, and cars that never raced', () => {
    expect(
      positionQuality([
        ...Array.from({ length: 20 }, () => fresh),
        { positionRate: 3.7, lapStarts: 54, roughLapStarts: 1 },
        // Didn't start, or out on lap 1
        { positionRate: 0, lapStarts: 0, roughLapStarts: 0 }
      ])
    ).toBe('good');
  });

  it('is approximate when many cars send ~1 position a second (2026 Hungary)', () => {
    const coarse = { positionRate: 1, lapStarts: 68, roughLapStarts: 0 };

    expect(
      positionQuality([...Array.from({ length: 15 }, () => fresh), ...Array(7).fill(coarse)])
    ).toBe('approximate');
  });

  it('is approximate when many lap starts had to be placed from the timing', () => {
    const shifted = { positionRate: 3.8, lapStarts: 56, roughLapStarts: 8 };

    expect(positionQuality(Array.from({ length: 20 }, () => shifted))).toBe('approximate');
  });
});
