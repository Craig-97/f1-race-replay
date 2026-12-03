import { ReactNode } from 'react';
import { act, renderHook } from '@testing-library/react';
import { decodeTimeline } from '~/lib/replay';
import { ReplayStore, ReplayStoreProvider, useReplayStoreApi } from '~/state/replay';
import { useReplayClock } from './useReplayClock';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

const timeline = decodeTimeline(sampleTimeline);

const wrapper = ({ children }: { children: ReactNode }) => (
  <ReplayStoreProvider timeline={timeline}>{children}</ReplayStoreProvider>
);

/* Mounts the clock and returns its store */
const mountClock = () => {
  const { result, unmount } = renderHook(
    () => {
      useReplayClock();
      return useReplayStoreApi();
    },
    { wrapper }
  );
  return { store: result.current as ReplayStore, unmount };
};

const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));

describe('useReplayClock', () => {
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'setTimeout']
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("doesn't move while paused", () => {
    const { store } = mountClock();

    advance(2000);

    expect(store.getState().clock.get()).toBe(0);
  });

  it('advances replay time by wall time × speed while playing', () => {
    const { store } = mountClock();
    act(() => {
      store.getState().setSpeed(2);
      store.getState().play();
    });

    advance(3000);

    expect(store.getState().clock.get()).toBeCloseTo(6, 0);
  });

  it('waits while the scrubber is held, then carries on without a jump', () => {
    const { store } = mountClock();
    act(() => {
      store.getState().setSpeed(10);
      store.getState().play();
    });
    advance(1000);
    act(() => store.getState().grab());
    const held = store.getState().clock.get();

    advance(5000);
    expect(store.getState().clock.get()).toBe(held);
    act(() => store.getState().release());
    advance(1000);

    expect(store.getState().clock.get()).toBeCloseTo(held + 10, 0);
  });

  it('changes speed without a jump', () => {
    const { store } = mountClock();
    act(() => {
      store.getState().setSpeed(10);
      store.getState().play();
    });
    advance(1000);
    const before = store.getState().clock.get();

    act(() => store.getState().setSpeed(1));
    advance(1000);

    expect(before).toBeCloseTo(10, 0);
    expect(store.getState().clock.get()).toBeCloseTo(11, 0);
  });

  it('refreshes the tower about 4 times a second, not every frame', () => {
    const { store } = mountClock();
    const syncTower = vi.spyOn(store.getState(), 'syncTower');
    act(() => {
      store.getState().setSpeed(10);
      store.getState().play();
    });

    advance(1000);

    expect(syncTower.mock.calls.length).toBeGreaterThanOrEqual(3);
    expect(syncTower.mock.calls.length).toBeLessThanOrEqual(4);
    expect(store.getState().tower.clock).toBeGreaterThan(-10);
  });

  it('carries on from a seek', () => {
    const { store } = mountClock();
    act(() => {
      store.getState().setSpeed(10);
      store.getState().play();
    });
    advance(500);

    act(() => store.getState().seek(50));
    advance(1000);

    expect(store.getState().clock.get()).toBeCloseTo(60, 0);
  });

  it('stops at the end and marks the replay ended', () => {
    const { store } = mountClock();
    act(() => {
      store.getState().setSpeed(10);
      store.getState().seek(95);
      store.getState().play();
    });

    advance(2000);

    expect(store.getState().clock.get()).toBe(100);
    expect(store.getState()).toMatchObject({ playing: false, ended: true });
    expect(store.getState().tower.trackStatus).toBe('chequered');
  });

  it('pauses when the tab is hidden', () => {
    const { store } = mountClock();
    act(() => store.getState().play());
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);

    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    const at = store.getState().clock.get();
    advance(1000);

    expect(store.getState().playing).toBe(false);
    expect(store.getState().clock.get()).toBe(at);
    hidden.mockRestore();
  });

  it('stops its loop on unmount', () => {
    const { store, unmount } = mountClock();
    act(() => store.getState().play());

    unmount();
    advance(1000);

    expect(store.getState().clock.get()).toBe(0);
  });
});
