import { renderHook } from '@testing-library/react';
import { domMax, FeatureBundle } from 'motion/react';
import { useLayoutFeatures } from './useLayoutFeatures';

describe('useLayoutFeatures', () => {
  it('loads the layout features on demand, then hands them over at once to later mounts', async () => {
    const first = renderHook(() => useLayoutFeatures()).result.current;
    expect(first).toBeTypeOf('function');
    await expect((first as () => Promise<FeatureBundle>)()).resolves.toBe(domMax);

    expect(renderHook(() => useLayoutFeatures()).result.current).toBe(domMax);
  });

  it('keeps what it gave a mount for that mount', async () => {
    const { result, rerender } = renderHook(() => useLayoutFeatures());
    const features = result.current;
    rerender();
    expect(result.current).toBe(features);
  });
});
