import { act, renderHook } from '@testing-library/react';
import { useElapsedSeconds } from './useElapsedSeconds';

describe('useElapsedSeconds', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('counts whole seconds and starts again from 0 when the key changes', () => {
    const { result, rerender } = renderHook(({ key }) => useElapsedSeconds(key), {
      initialProps: { key: 'loading' }
    });

    expect(result.current).toBe(0);
    act(() => vi.advanceTimersByTime(4000));
    expect(result.current).toBe(4);

    rerender({ key: 'retrying' });
    expect(result.current).toBe(0);
    act(() => vi.advanceTimersByTime(2000));
    expect(result.current).toBe(2);
  });
});
