import { act, render, waitFor } from '@testing-library/react';
import { decodeTimeline } from '~/lib/replay';
import { ReplayStore, ReplayStoreProvider, useReplayStoreApi } from '~/state/replay';
import { RainOverlay } from './RainOverlay';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

const motionState = vi.hoisted(() => ({ reduce: false }));
vi.mock('motion/react', async importOriginal => ({
  ...(await importOriginal<object>()),
  useReducedMotion: () => motionState.reduce
}));

// Dry at 0 s, raining from 60 s
const timeline = decodeTimeline(sampleTimeline);

const renderRain = () => {
  let store: ReplayStore | undefined;
  const Capture = () => {
    store = useReplayStoreApi();
    return null;
  };
  const { container } = render(
    <ReplayStoreProvider timeline={timeline}>
      <Capture />
      <RainOverlay />
    </ReplayStoreProvider>
  );
  return { store: store!, container };
};

const layers = (container: HTMLElement) => container.querySelectorAll('.rain-layer');

describe('RainOverlay', () => {
  beforeEach(() => {
    motionState.reduce = false;
  });

  it('draws nothing while it is dry', () => {
    const { container } = renderRain();

    expect(layers(container)).toHaveLength(0);
  });

  it('rains at a wet moment, decorative and out of the pointer’s way', () => {
    const { store, container } = renderRain();

    act(() => store.getState().seek(61));

    expect(layers(container)).toHaveLength(2);
    const overlay = layers(container)[0].parentElement!;
    expect(overlay).toHaveAttribute('aria-hidden', 'true');
    expect(overlay).toHaveClass('pointer-events-none');
  });

  it('stands still while paused or scrubbing and falls while playing', () => {
    const { store, container } = renderRain();
    act(() => store.getState().seek(61));
    const paused = () => [...layers(container)].map(layer => layer.getAttribute('data-paused'));

    expect(paused()).toEqual(['true', 'true']);

    act(() => store.getState().play());
    expect(paused()).toEqual(['false', 'false']);

    act(() => store.getState().grab());
    expect(paused()).toEqual(['true', 'true']);
  });

  it('goes when the reading turns dry again', async () => {
    const { store, container } = renderRain();
    act(() => store.getState().seek(61));

    act(() => store.getState().seek(0));

    await waitFor(() => expect(layers(container)).toHaveLength(0));
  });

  it('draws no rain with reduced motion', () => {
    motionState.reduce = true;
    const { store, container } = renderRain();

    act(() => store.getState().seek(61));

    expect(layers(container)).toHaveLength(0);
  });
});
