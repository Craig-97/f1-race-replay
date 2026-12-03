// @vitest-environment node
import { forSpeed } from './forSpeed';

describe('forSpeed', () => {
  const spring = { type: 'spring', bounce: 0.2, visualDuration: 0.5 } as const;
  const tween = { duration: 0.3, ease: 'easeOut' } as const;

  it('leaves 1× and 2× alone', () => {
    expect(forSpeed(spring, 1)).toEqual(spring);
    expect(forSpeed(tween, 2)).toEqual(tween);
  });

  it('shortens a spring and a tween by speed / 2', () => {
    expect(forSpeed(spring, 10).visualDuration).toBeCloseTo(0.1);
    expect(forSpeed(tween, 60).duration).toBeCloseTo(0.01);
    expect(forSpeed(spring, 10)).toMatchObject({ type: 'spring', bounce: 0.2 });
    expect(forSpeed(tween, 10)).toMatchObject({ ease: 'easeOut' });
  });
});
