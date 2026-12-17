import { renderHook, waitFor } from '@testing-library/react';
import { domAnimation, domMax } from 'motion/react';
import { useLayoutFeatures } from './useLayoutFeatures';

describe('useLayoutFeatures', () => {
  it('starts with the root’s features, then swaps to the layout ones once they load', async () => {
    const { result } = renderHook(() => useLayoutFeatures());
    expect(result.current).toBe(domAnimation);
    await waitFor(() => expect(result.current).toBe(domMax));
  });

  it('ignores the load after unmounting', async () => {
    const { result, unmount } = renderHook(() => useLayoutFeatures());
    unmount();
    await import('./features');
    expect(result.current).toBe(domAnimation);
  });
});
