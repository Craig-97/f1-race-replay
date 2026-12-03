// @vitest-environment node
import { getCircuitOutline } from './circuits';

describe('getCircuitOutline', () => {
  it('returns the committed outline for a known circuit', () => {
    const yasMarina = getCircuitOutline(70);

    expect(yasMarina).toMatchObject({
      name: 'Yas Marina Circuit',
      viewBox: [0, 0, 1000, expect.any(Number)],
      start: [expect.any(Number), expect.any(Number)],
      startAngle: expect.any(Number)
    });
    expect(yasMarina?.path).toMatch(/^M\d+ \d+(L\d+ \d+)+Z$/);
  });

  it('is undefined for a circuit not in the file', () => {
    expect(getCircuitOutline(99999)).toBeUndefined();
  });
});
