import { act, render, waitFor } from '@testing-library/react';
import { decodeTimeline } from '~/lib/replay';
import { ReplayStore, ReplayStoreProvider, useReplayStoreApi } from '~/state/replay';
import { StartLights } from './StartLights';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

// Session 42: hold 2.6 s, so the gantry enters at 2.8, lights come on at 3.4, 4.4 … 7.4, out at 10
const timeline = decodeTimeline(sampleTimeline);

const Capture = ({ onStore }: { onStore: (store: ReplayStore) => void }) => {
  onStore(useReplayStoreApi());
  return null;
};

const renderLights = () => {
  let store: ReplayStore | undefined;
  const view = render(
    <ReplayStoreProvider timeline={timeline}>
      <Capture onStore={captured => (store = captured)} />
      <StartLights />
    </ReplayStoreProvider>
  );
  const lamps = () => view.container.querySelectorAll('[data-lit]').length;
  const litLamps = () => view.container.querySelectorAll('[data-lit="true"]').length;
  return { store: store!, lamps, litLamps };
};

const gone = (lamps: () => number) => waitFor(() => expect(lamps()).toBe(0), { timeout: 3000 });

describe('StartLights', () => {
  it('is hidden on the grid', () => {
    const { lamps } = renderLights();
    expect(lamps()).toBe(0);
  });

  it('is hidden from screen readers', () => {
    const { store, lamps } = renderLights();
    act(() => store.getState().seek(2.9));
    expect(lamps()).toBe(10);
    expect(document.querySelector('[aria-hidden="true"]')).toContainElement(
      document.querySelector('[data-lit]') as HTMLElement
    );
  });

  it('shows the lit columns for the time it is seeked to', () => {
    const { store, lamps, litLamps } = renderLights();

    act(() => store.getState().seek(2.9));
    expect(lamps()).toBe(10);
    expect(litLamps()).toBe(0);

    act(() => store.getState().seek(5.5));
    expect(litLamps()).toBe(6);

    act(() => store.getState().seek(9.9));
    expect(litLamps()).toBe(10);
  });

  it('goes dark at lights out and is removed after one more second', async () => {
    const { store, lamps, litLamps } = renderLights();
    act(() => store.getState().seek(9.9));
    expect(litLamps()).toBe(10);

    act(() => store.getState().seek(10));
    expect(lamps()).toBe(10);
    expect(litLamps()).toBe(0);

    act(() => store.getState().seek(11));
    await gone(lamps);
  });

  it('hides again when seeking back before the entrance, and plays again after a restart', async () => {
    const { store, lamps, litLamps } = renderLights();
    act(() => store.getState().seek(5.5));
    act(() => store.getState().seek(0));
    await gone(lamps);

    act(() => store.getState().seek(30));
    act(() => store.getState().restart());
    act(() => store.getState().pause());
    expect(store.getState().clock.get()).toBe(0);
    expect(lamps()).toBe(0);

    act(() => store.getState().seek(3.5));
    expect(litLamps()).toBe(2);
  });
});
