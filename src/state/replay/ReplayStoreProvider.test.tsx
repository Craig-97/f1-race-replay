import { act, render, renderHook, screen } from '@testing-library/react';
import { decodeTimeline } from '~/lib/replay';
import { ReplayStore } from './replayStore';
import { ReplayStoreProvider, useReplayStore, useReplayStoreApi } from './ReplayStoreProvider';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

const timeline = decodeTimeline(sampleTimeline);

const Speed = ({ label, onStore }: { label: string; onStore: (store: ReplayStore) => void }) => {
  onStore(useReplayStoreApi());
  const speed = useReplayStore(s => s.speed);
  return (
    <p>
      {label}: {speed}×
    </p>
  );
};

describe('ReplayStoreProvider', () => {
  it('gives each provider its own store', () => {
    const stores: Record<string, ReplayStore> = {};
    render(
      <>
        <ReplayStoreProvider timeline={timeline}>
          <Speed label="First" onStore={store => (stores.first = store)} />
        </ReplayStoreProvider>
        <ReplayStoreProvider timeline={timeline}>
          <Speed label="Second" onStore={store => (stores.second = store)} />
        </ReplayStoreProvider>
      </>
    );

    expect(stores.first).not.toBe(stores.second);
    act(() => {
      stores.first.getState().setSpeed(30);
      stores.first.getState().togglePin(3);
    });

    expect(screen.getByText('First: 30×')).toBeInTheDocument();
    expect(screen.getByText('Second: 10×')).toBeInTheDocument();
    expect(stores.second.getState().pinned).toBeNull();
  });

  it('keeps its store across re-renders', () => {
    const seen = new Set<ReplayStore>();
    const { rerender } = render(
      <ReplayStoreProvider timeline={timeline}>
        <Speed label="Only" onStore={store => seen.add(store)} />
      </ReplayStoreProvider>
    );

    rerender(
      <ReplayStoreProvider timeline={timeline}>
        <Speed label="Only" onStore={store => seen.add(store)} />
      </ReplayStoreProvider>
    );

    expect(seen.size).toBe(1);
  });

  it('creates its store when the timeline arrives, and keeps it if a new one is passed', () => {
    const seen = new Set<ReplayStore>();
    const player = (loaded?: typeof timeline) => (
      <ReplayStoreProvider timeline={loaded}>
        {loaded ? <Speed label="Late" onStore={store => seen.add(store)} /> : <p>Loading</p>}
      </ReplayStoreProvider>
    );
    const { rerender } = render(player());
    expect(screen.getByText('Loading')).toBeInTheDocument();

    rerender(player(timeline));
    rerender(player(decodeTimeline(sampleTimeline)));

    expect(screen.getByText('Late: 10×')).toBeInTheDocument();
    expect(seen.size).toBe(1);
  });

  it('starts fresh when keyed by another race', () => {
    const seen: ReplayStore[] = [];
    const player = (sessionKey: number) => (
      <ReplayStoreProvider key={sessionKey} timeline={timeline}>
        <Speed label="Player" onStore={store => seen.push(store)} />
      </ReplayStoreProvider>
    );
    const { rerender } = render(player(1));
    act(() => seen.at(-1)!.getState().setSpeed(60));

    rerender(player(2));

    expect(screen.getByText('Player: 10×')).toBeInTheDocument();
  });

  it('throws when read outside a provider', () => {
    vi.spyOn(console, 'error').mockImplementation(vi.fn());

    expect(() => renderHook(() => useReplayStore(s => s.speed))).toThrow(/ReplayStoreProvider/);
    vi.restoreAllMocks();
  });
});
