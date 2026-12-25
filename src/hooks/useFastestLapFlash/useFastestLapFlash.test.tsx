import { act, renderHook } from '@testing-library/react';
import { useFastestLapFlash } from './useFastestLapFlash';

const setup = (best: number) =>
  renderHook(
    (props: Parameters<typeof useFastestLapFlash>[1] & { best: number }) =>
      useFastestLapFlash(props.best, props),
    { initialProps: { best, driver: 1 as number | null, enabled: true } }
  );

describe('useFastestLapFlash', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows a quicker lap for four seconds', () => {
    const { result, rerender } = setup(90);
    expect(result.current).toBeNull();

    rerender({ best: 88.5, driver: 3, enabled: true });
    expect(result.current).toMatchObject({ driver: 3, time: 88.5 });

    act(() => vi.advanceTimersByTime(3900));
    expect(result.current).not.toBeNull();
    act(() => vi.advanceTimersByTime(200));
    expect(result.current).toBeNull();
  });

  it('gives a quicker one its own full time, even by the same driver', () => {
    const { result, rerender } = setup(90);
    rerender({ best: 89, driver: 1, enabled: true });
    act(() => vi.advanceTimersByTime(3000));

    rerender({ best: 88, driver: 1, enabled: true });
    act(() => vi.advanceTimersByTime(3000));
    expect(result.current).toMatchObject({ time: 88 });
  });

  it.each([
    ["the race's first", { from: Infinity, best: 90, driver: 1, enabled: true }],
    ['an older one after going back', { from: 88, best: 90, driver: 1, enabled: true }],
    ['one a long seek passed', { from: 90, best: 88, driver: 1, enabled: false }],
    ["a retired car's", { from: 90, best: 88, driver: null, enabled: true }]
  ])('does not show %s', (_, { from, ...props }) => {
    const { result, rerender } = setup(from);
    rerender(props);
    expect(result.current).toBeNull();
  });
});
