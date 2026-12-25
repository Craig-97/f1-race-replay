import { ReactNode } from 'react';
import { act, renderHook } from '@testing-library/react';
import { setSoundMuted } from '~/lib/preferences';
import { decodeTimeline } from '~/lib/replay';
import { ReplayStore, ReplayStoreProvider, useReplayStoreApi } from '~/state/replay';
import { useStartSounds } from './useStartSounds';
import { FakeAudioContext } from '~/test/fakeAudioContext';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

// Lights out at 10 s, the crowd's peak 5.7 s into its recording
const timeline = decodeTimeline({ ...sampleTimeline, duration: 100 });

const setup = () => {
  let store: ReplayStore | undefined;
  const Capture = ({ children }: { children: ReactNode }) => {
    store = useReplayStoreApi();
    return children;
  };
  renderHook(() => useStartSounds(), {
    wrapper: ({ children }) => (
      <ReplayStoreProvider timeline={timeline}>
        <Capture>{children}</Capture>
      </ReplayStoreProvider>
    )
  });
  const { clock } = store!.getState();
  return { store: store!, advance: (to: number) => act(() => clock.set(to)) };
};

const context = () => FakeAudioContext.instances.at(-1)!;
/* Every time the crowd was started */
const crowds = () => context().nodes.filter(node => node.buffer === 'crowd');
const loaded = () => act(async () => new Promise(resolve => setTimeout(resolve)));

const stubFetch = (response: () => Promise<Response>) => {
  const fetch = vi.fn(response);
  vi.stubGlobal('fetch', fetch);
  return fetch;
};
const file = () => Promise.resolve(new Response(new Uint8Array(4)));

describe('the crowd at the start', () => {
  beforeEach(() => {
    FakeAudioContext.instances = [];
    vi.stubGlobal('AudioContext', FakeAudioContext);
    localStorage.clear();
    setSoundMuted(false);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('is fetched on Play, once', async () => {
    const fetch = stubFetch(file);
    const { store } = setup();
    expect(fetch).not.toHaveBeenCalled();
    act(() => store.getState().play());
    await loaded();
    act(() => store.getState().pause());
    act(() => store.getState().play());
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['muted', () => setSoundMuted(true)],
    ['too fast to hear', (store: ReplayStore) => store.getState().setSpeed(5)],
    ['past the start', (store: ReplayStore) => store.getState().seek(11)]
  ])('is not fetched when %s', (_when, set) => {
    const fetch = stubFetch(file);
    const { store } = setup();
    act(() => set(store));
    act(() => store.getState().play());
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each([
    [1, 4.3],
    [2, 0]
  ])('starts in time to peak at lights out at %d×', async (speed, from) => {
    stubFetch(file);
    const { store, advance } = setup();
    act(() => store.getState().setSpeed(speed as 1 | 2));
    act(() => store.getState().play());
    await loaded();
    for (let time = 0.1; time < 10; time += 0.1) {
      advance(time);
      if (crowds().length > 0) {
        expect(time).toBeCloseTo(Math.max(from, 0.1), 0);
        expect(crowds()[0].offset).toBeCloseTo(5.7 - (10 - time) / speed);
        break;
      }
    }
    advance(10);
    expect(crowds()).toHaveLength(1);
  });

  it('goes quiet on a pause, a seek or the scrubber, and joins where the replay is', async () => {
    stubFetch(file);
    const { store, advance } = setup();
    act(() => store.getState().play());
    await loaded();
    advance(6);
    act(() => store.getState().pause());
    expect(crowds()[0].stopped).toBe(true);

    act(() => store.getState().play());
    advance(6.1);
    expect(crowds()).toHaveLength(2);
    act(() => store.getState().seek(12));
    expect(crowds()[1].stopped).toBe(true);
    advance(12.1);
    expect(crowds()[2].offset).toBeCloseTo(7.8);

    act(() => store.getState().grab());
    expect(crowds()[2].stopped).toBe(true);
  });

  it('keeps the audio running until it has died away', async () => {
    stubFetch(file);
    const { store, advance } = setup();
    act(() => store.getState().play());
    await loaded();
    // Past the launch, whose end a suspend would wait for
    act(() => store.getState().seek(11));
    for (let time = 11.5; time < 17; time += 0.5) advance(time);
    await act(async () => new Promise(resolve => setTimeout(resolve, 250)));
    expect(context().state).toBe('running');
    advance(18);
    expect(crowds()[0].stopped).toBe(true);
    await act(async () => new Promise(resolve => setTimeout(resolve, 250)));
    expect(context().state).toBe('suspended');
  });

  it.each([
    ['offline', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['missing', () => Promise.resolve(new Response(null, { status: 404 }))],
    ['broken', () => Promise.resolve(new Response(new Uint8Array(0)))]
  ])('leaves the other sounds alone when the file is %s', async (_what, response) => {
    stubFetch(response);
    const { store, advance } = setup();
    act(() => store.getState().play());
    await loaded();
    for (let time = 9; time <= 10.5; time += 0.5) advance(time);
    expect(crowds()).toHaveLength(0);
    // The rev's loop, then the launch's rumble and wheelspin
    expect(context().nodes.filter(node => node.kind === 'source')).toHaveLength(3);
  });
});
