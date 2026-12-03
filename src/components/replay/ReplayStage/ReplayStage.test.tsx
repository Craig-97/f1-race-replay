import { Activity } from 'react';
import { act, render } from '@testing-library/react';
import { decodeTimeline } from '~/lib/replay';
import { ReplayStore, ReplayStoreProvider, useReplayStoreApi } from '~/state/replay';
import { ReplayStage } from './ReplayStage';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

const timeline = decodeTimeline(sampleTimeline);

/* The replay page as Next.js keeps it after a navigation: alive, but maybe hidden */
const renderPage = (mode: 'visible' | 'hidden') => {
  let store: ReplayStore | undefined;
  const Capture = () => {
    store = useReplayStoreApi();
    return null;
  };
  const page = (visible: 'visible' | 'hidden') => (
    <ReplayStoreProvider timeline={timeline}>
      <Capture />
      <Activity mode={visible}>
        <ReplayStage header={<h1>Replay</h1>} raceName="Test Grand Prix" />
      </Activity>
    </ReplayStoreProvider>
  );
  const view = render(page(mode));
  return { store: store!, show: (next: 'visible' | 'hidden') => view.rerender(page(next)) };
};

describe('ReplayStage', () => {
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'setTimeout']
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('stops the clock and opens fresh, paused on the grid, after its page was hidden', () => {
    const { store, show } = renderPage('visible');
    act(() => {
      store.getState().setGapMode('leader');
      store.getState().togglePin(3);
      store.getState().setSpeed(10);
      store.getState().play();
    });
    act(() => vi.advanceTimersByTime(1000));
    expect(store.getState().clock.get()).toBeGreaterThan(5);

    show('hidden');
    act(() => vi.advanceTimersByTime(1000));
    expect(store.getState().clock.get()).toBe(0);

    show('visible');
    act(() => vi.advanceTimersByTime(1000));

    expect(store.getState()).toMatchObject({
      playing: false,
      speed: 1,
      gapMode: 'interval',
      pinned: null
    });
    expect(store.getState().clock.get()).toBe(0);
  });
});
