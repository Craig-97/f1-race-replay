import { act, render, waitFor } from '@testing-library/react';
import { decodeTimeline } from '~/lib/replay';
import { ReplayStore, ReplayStoreProvider, useReplayStoreApi } from '~/state/replay';
import { TrackMap } from './TrackMap';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

// Car 3 pits 45-55 s; car 2 retires at 50 s; car 4 is disqualified (gone at the flag)
const timeline = decodeTimeline(sampleTimeline);

const renderMap = () => {
  let store: ReplayStore | undefined;
  const Capture = () => {
    store = useReplayStoreApi();
    return null;
  };
  const view = render(
    <ReplayStoreProvider timeline={timeline}>
      <TrackMap raceName="Test Grand Prix" />
      <Capture />
    </ReplayStoreProvider>
  );
  const opacity = (code: string) =>
    Number(
      view.container.querySelector<SVGGElement>(`[data-driver="${code}"]`)!.style.opacity || 1
    );
  return { store: store!, opacity };
};

describe('TrackMap car status', () => {
  it('dims a car in the pit lane to 40% and restores it when it leaves', async () => {
    const { store, opacity } = renderMap();

    act(() => store.getState().seek(52));
    await waitFor(() => expect(opacity('D3')).toBeCloseTo(0.4, 1));
    expect(opacity('D1')).toBe(1);

    act(() => store.getState().seek(60));
    await waitFor(() => expect(opacity('D3')).toBe(1));
  });

  it('fades a retired car out, and brings it back when scrubbing to before it retired', async () => {
    const { store, opacity } = renderMap();

    act(() => store.getState().seek(60));
    await waitFor(() => expect(opacity('D2')).toBe(0));

    act(() => store.getState().seek(30));
    await waitFor(() => expect(opacity('D2')).toBe(1));
  });

  it('hides retired and disqualified cars at exactly the end, leaving the finishers', async () => {
    const { store, opacity } = renderMap();

    act(() => store.getState().seek(100));

    await waitFor(() => {
      expect(opacity('D2')).toBe(0);
      expect(opacity('D4')).toBe(0);
    });
    expect(opacity('D1')).toBe(1);
    expect(opacity('D3')).toBe(1);
  });
});
