import { renderHook } from '@testing-library/react';
import { useShortestAngle } from './useShortestAngle';

vi.mock('motion/react', async importOriginal => ({
  ...(await importOriginal()),
  // Reduced motion: the value jumps, so it can be read at once
  useReducedMotion: () => true
}));

describe('useShortestAngle', () => {
  it('turns the short way round: 350° → 10° is 20°, not 340°', () => {
    const { result, rerender } = renderHook(({ target }) => useShortestAngle(target), {
      initialProps: { target: 350 }
    });
    expect(result.current.get()).toBe(350);

    rerender({ target: 10 });
    expect(result.current.get()).toBe(370);

    rerender({ target: 300 });
    expect(result.current.get()).toBe(300);
  });
});
