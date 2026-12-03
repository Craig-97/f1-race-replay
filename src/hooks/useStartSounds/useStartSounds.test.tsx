import { ReactNode } from 'react';
import { act, renderHook } from '@testing-library/react';
import { setSoundMuted } from '~/lib/preferences';
import { decodeTimeline } from '~/lib/replay';
import { ReplayStore, ReplayStoreProvider, useReplayStoreApi } from '~/state/replay';
import { useStartSounds } from './useStartSounds';
import { FakeAudioContext } from '~/test/fakeAudioContext';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

// Session 42: lights at 3.4, 4.4, 5.4, 6.4, 7.4 and out at 10; the rev builds from 2.8
const timeline = decodeTimeline(sampleTimeline);

const setup = () => {
  let store: ReplayStore | undefined;
  const Capture = ({ children }: { children: ReactNode }) => {
    store = useReplayStoreApi();
    return children;
  };
  const view = renderHook(() => useStartSounds(), {
    wrapper: ({ children }) => (
      <ReplayStoreProvider timeline={timeline}>
        <Capture>{children}</Capture>
      </ReplayStoreProvider>
    )
  });
  const state = store!.getState();
  /* One animation frame of playback */
  const advance = (to: number) => act(() => state.clock.set(to));
  return { store: store!, advance, ...view };
};

const context = () => FakeAudioContext.instances.at(-1)!;
const beeps = () =>
  context()
    .oscillators('sine')
    .filter(node => node.frequency.value === 360).length;
/* Each launch makes two noise sources (rumble, wheelspin); the rev has one looping one */
const launches = () => (context().nodes.filter(node => node.kind === 'source').length - 1) / 2;

describe('useStartSounds', () => {
  beforeEach(() => {
    FakeAudioContext.instances = [];
    vi.stubGlobal('AudioContext', FakeAudioContext);
    localStorage.clear();
    setSoundMuted(false);
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('makes no audio context until Play is pressed', () => {
    const { store } = setup();
    expect(FakeAudioContext.instances).toHaveLength(0);

    act(() => store.getState().setSpeed(1));
    expect(FakeAudioContext.instances).toHaveLength(0);

    act(() => store.getState().play());
    expect(FakeAudioContext.instances).toHaveLength(1);
    expect(context().state).toBe('running');
  });

  it('beeps for each light crossed at 1× and 2×, and launches once at lights out', () => {
    const { store, advance } = setup();
    act(() => {
      store.getState().setSpeed(1);
      store.getState().play();
    });

    for (let time = 0.25; time <= 10.5; time += 0.25) advance(time);
    expect(beeps()).toBe(5);
    expect(launches()).toBe(1);

    for (let time = 10.75; time <= 12; time += 0.25) advance(time);
    expect(launches()).toBe(1);
  });

  it('beeps at 2× too', () => {
    const { store, advance } = setup();
    act(() => {
      store.getState().setSpeed(2);
      store.getState().play();
    });
    for (let time = 0.5; time <= 10; time += 0.5) advance(time);
    expect(beeps()).toBe(5);
  });

  it('plays nothing at 5× and faster', () => {
    const { store, advance } = setup();
    act(() => {
      store.getState().setSpeed(5);
      store.getState().play();
    });
    for (let time = 1; time <= 12; time += 1) advance(time);

    expect(beeps()).toBe(0);
    expect(launches()).toBe(0);
  });

  it('plays nothing when muted, and nothing after a seek', () => {
    const { store, advance } = setup();
    act(() => {
      store.getState().setSpeed(1);
      store.getState().play();
    });

    act(() => store.getState().seek(5.5));
    expect(beeps()).toBe(0);
    advance(5.75);
    expect(beeps()).toBe(0);

    act(() => setSoundMuted(true));
    advance(6.5);
    expect(beeps()).toBe(0);
  });

  it('silences the rev when paused, scrubbing or sped up, and brings it back', () => {
    const { store, advance } = setup();
    act(() => {
      store.getState().setSpeed(1);
      store.getState().play();
    });
    advance(6);
    const rev = () => context().nodes.filter(node => node.kind === 'gain')[1].gain;
    expect(rev().target).toBeGreaterThan(0);

    act(() => store.getState().pause());
    expect(rev().target).toBe(0);

    act(() => store.getState().play());
    advance(6.25);
    expect(rev().target).toBeGreaterThan(0);

    act(() => store.getState().setSpeed(5));
    expect(rev().target).toBe(0);
    act(() => store.getState().setSpeed(2));
    expect(rev().target).toBeGreaterThan(0);

    act(() => store.getState().grab());
    expect(rev().target).toBe(0);
  });

  it('suspends the context while paused and wakes it on Play', () => {
    const { store } = setup();
    act(() => store.getState().play());
    act(() => store.getState().pause());
    act(() => vi.advanceTimersByTime(300));
    expect(context().state).toBe('suspended');

    act(() => store.getState().play());
    expect(context().state).toBe('running');
  });

  it('ramps the master gain to 0 when muted, and makes the context on unmute', () => {
    setSoundMuted(true);
    const { store } = setup();
    expect(FakeAudioContext.instances).toHaveLength(0);

    act(() => setSoundMuted(false));
    expect(FakeAudioContext.instances).toHaveLength(1);

    act(() => store.getState().play());
    const master = context().nodes.find(node => node.kind === 'gain')!;
    act(() => setSoundMuted(true));
    expect(master.gain.target).toBe(0);
    act(() => setSoundMuted(false));
    expect(master.gain.target).toBe(0.35);
  });

  it('suspends again when unmuted after the start is over', () => {
    const { store, advance } = setup();
    act(() => {
      store.getState().setSpeed(1);
      store.getState().play();
    });
    for (let time = 0.25; time <= 11.5; time += 0.25) advance(time);
    act(() => setSoundMuted(true));
    act(() => vi.advanceTimersByTime(3000));
    expect(context().state).toBe('suspended');

    act(() => setSoundMuted(false));
    expect(context().state).toBe('running');
    // The suspend waits for the launch voice (the fake clock doesn't move), so give it time
    act(() => vi.advanceTimersByTime(2000));
    expect(context().state).toBe('suspended');
  });

  it('lets the launch finish before suspending when paused just after lights out', () => {
    const { store, advance } = setup();
    act(() => {
      store.getState().setSpeed(1);
      store.getState().play();
    });
    advance(9.9);
    advance(10.1);
    expect(launches()).toBe(1);

    act(() => store.getState().pause());
    act(() => vi.advanceTimersByTime(500));
    expect(context().state).toBe('running');
    act(() => vi.advanceTimersByTime(2000));
    expect(context().state).toBe('suspended');
  });

  it('does not make a context when another tab unmutes', () => {
    setSoundMuted(true);
    setup();

    act(() => {
      localStorage.setItem('f1-replay.sound.v1', 'on');
      window.dispatchEvent(new StorageEvent('storage', { key: 'f1-replay.sound.v1' }));
    });

    expect(FakeAudioContext.instances).toHaveLength(0);
  });

  it('suspends the context once the start is over while playing, and wakes it if the replay goes back', () => {
    const { store, advance } = setup();
    act(() => {
      store.getState().setSpeed(1);
      store.getState().play();
    });
    for (let time = 0.25; time <= 11.5; time += 0.25) advance(time);
    act(() => vi.advanceTimersByTime(3000));
    expect(context().state).toBe('suspended');

    act(() => store.getState().seek(5));
    expect(context().state).toBe('running');
  });

  it('closes the context on unmount', () => {
    const { store, unmount } = setup();
    act(() => store.getState().play());
    unmount();
    expect(context().state).toBe('closed');
  });

  it('silences the rev when muted mid-rev, and plays no launch at lights out', () => {
    const { store, advance } = setup();
    act(() => {
      store.getState().setSpeed(1);
      store.getState().play();
    });
    advance(6);
    const rev = () => context().nodes.filter(node => node.kind === 'gain')[1].gain;
    expect(rev().target).toBeGreaterThan(0);

    act(() => setSoundMuted(true));
    expect(rev().target).toBe(0);
    for (let time = 6.25; time <= 10.5; time += 0.25) advance(time);
    expect(launches()).toBe(0);
    expect(beeps()).toBe(0);
  });

  it('plays nothing when going backwards, and plays the sequence again after a restart', () => {
    const { store, advance } = setup();
    act(() => {
      store.getState().setSpeed(1);
      store.getState().play();
    });
    for (let time = 0.25; time <= 10.5; time += 0.25) advance(time);
    expect(beeps()).toBe(5);

    act(() => store.getState().restart());
    for (let time = 0.25; time <= 10.5; time += 0.25) advance(time);
    expect(beeps()).toBe(10);
    expect(launches()).toBe(2);
  });

  it('plays nothing while scrubbing', () => {
    const { store, advance } = setup();
    act(() => {
      store.getState().setSpeed(1);
      store.getState().play();
      store.getState().grab();
    });
    for (let time = 3; time <= 5; time += 0.25) advance(time);
    expect(beeps()).toBe(0);
  });
});
