import { CROWD_LENGTH, CROWD_PEAK } from './crowd';
import { crowdOffsetAt } from './crowdOffset';

describe('crowdOffsetAt', () => {
  it.each([1, 2])('is at its loudest at lights out at %d×', speed => {
    const at = (time: number) => crowdOffsetAt(time, { lightsOut: 100, speed });
    expect(at(100)).toBe(CROWD_PEAK);
    expect(at(100 - speed)).toBeCloseTo(CROWD_PEAK - 1);
    expect(at(100 + 3 * speed)).toBeCloseTo(CROWD_PEAK + 3);
  });

  it('is silent before it starts and once it has died away', () => {
    const at = (time: number) => crowdOffsetAt(time, { lightsOut: 100, speed: 1 });
    expect(at(100 - CROWD_PEAK - 0.1)).toBeNull();
    expect(at(100 + CROWD_LENGTH - CROWD_PEAK + 0.1)).toBeNull();
  });
});
