import { act, render, waitFor } from '@testing-library/react';
import { decodeTimeline, ReplayTimeline } from '~/lib/replay';
import { ReplayStore, ReplayStoreProvider, useReplayStoreApi } from '~/state/replay';
import { TrackStatusTint } from './TrackStatusTint';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

// The fixture's Safety Car runs from 20 to 30 s and the chequered flag falls at 80 s
const withStatus = (trackStatus: ReplayTimeline['trackStatus']) =>
  decodeTimeline({ ...sampleTimeline, trackStatus });

const renderTint = (trackStatus: ReplayTimeline['trackStatus'] = sampleTimeline.trackStatus) => {
  let store: ReplayStore | undefined;
  const Capture = () => {
    store = useReplayStoreApi();
    return null;
  };
  const view = render(
    <ReplayStoreProvider timeline={withStatus(trackStatus)}>
      <svg>
        <TrackStatusTint path="M0 0L10 10" />
      </svg>
      <Capture />
    </ReplayStoreProvider>
  );
  const tint = () => view.container.querySelector('[data-tint]')?.getAttribute('data-tint');
  const flashing = () => view.container.querySelector('[data-flash]') !== null;
  const colourOf = (selector: string) =>
    view.container.querySelector(`${selector} path`)?.getAttribute('stroke');
  /* One frame of playback: the clock moves, the store knows it is playing */
  const play = (from: number) => {
    act(() => {
      store!.getState().clock.set(from);
      store!.getState().play();
    });
  };
  const step = (to: number) => act(() => store!.getState().clock.set(to));
  return { store: store!, tint, flashing, colourOf, play, step };
};

describe('TrackStatusTint tint', () => {
  it('tints the track yellow for a Safety Car and a Virtual Safety Car, red for a red flag', async () => {
    const sc = renderTint();
    act(() => sc.store.getState().seek(25));
    await waitFor(() => expect(sc.tint()).toBe('sc'));
    expect(sc.colourOf('[data-tint]')).toBe('var(--color-flag-yellow)');

    const vsc = renderTint([[200, 300, 'vsc']]);
    act(() => vsc.store.getState().seek(25));
    await waitFor(() => expect(vsc.tint()).toBe('vsc'));
    expect(vsc.colourOf('[data-tint]')).toBe('var(--color-flag-yellow)');

    const red = renderTint([[200, 300, 'red']]);
    act(() => red.store.getState().seek(25));
    await waitFor(() => expect(red.tint()).toBe('red'));
    expect(red.colourOf('[data-tint]')).toBe('var(--color-flag-red)');
  });

  it('leaves the track alone on green and at the chequered flag', async () => {
    const { store, tint } = renderTint();
    expect(tint()).toBeUndefined();

    act(() => store.getState().seek(25));
    await waitFor(() => expect(tint()).toBe('sc'));
    act(() => store.getState().seek(40));
    await waitFor(() => expect(tint()).toBeUndefined());

    act(() => store.getState().seek(85));
    expect(tint()).toBeUndefined();
  });
});

describe('TrackStatusTint green flash', () => {
  it.each([
    ['Safety Car', 'sc'],
    ['Virtual Safety Car', 'vsc'],
    ['red flag', 'red']
  ] as const)('flashes green when playing through %s to green', (_, kind) => {
    const { colourOf, flashing, play, step } = renderTint([[200, 300, kind]]);

    play(29.8);
    expect(flashing()).toBe(false);
    step(30.05);

    expect(flashing()).toBe(true);
    expect(colourOf('[data-flash]')).toBe('var(--color-flag-green)');
  });

  it('goes away after about a second', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const { flashing, play, step } = renderTint();
    play(29.8);
    step(30.05);
    expect(flashing()).toBe(true);

    act(() => vi.advanceTimersByTime(1200));

    expect(flashing()).toBe(false);
    vi.useRealTimers();
  });

  it('does not flash on a seek or scrub out of a period', () => {
    const { store, flashing, play, step } = renderTint();

    act(() => store.getState().seek(25));
    act(() => store.getState().seek(40));
    expect(flashing()).toBe(false);

    // Seeking out of the period (or by a small step) while playing
    play(25);
    act(() => store.getState().seek(35));
    expect(flashing()).toBe(false);
    play(29.9);
    act(() => store.getState().seekBy(0.2));
    expect(flashing()).toBe(false);

    // Scrubbing while the clock crosses the end with small steps
    act(() => {
      store.getState().seek(29.9);
      store.getState().grab();
    });
    step(30.1);
    expect(flashing()).toBe(false);
  });

  it('flashes at any speed, even when a frame steps the clock by over a second', () => {
    const fast = renderTint();
    act(() => fast.store.getState().setSpeed(60));
    fast.play(28.9);
    fast.step(30.1);
    expect(fast.flashing()).toBe(true);

    // A dropped frame at 60× (about 2 s of replay in one step) and a 10 s step at 60×
    const dropped = renderTint();
    act(() => dropped.store.getState().setSpeed(60));
    dropped.play(28.5);
    dropped.step(30.5);
    expect(dropped.flashing()).toBe(true);

    const huge = renderTint();
    act(() => huge.store.getState().setSpeed(60));
    huge.play(25);
    huge.step(35);
    expect(huge.flashing()).toBe(true);
  });

  it('does not flash on a seek at 60×', () => {
    const { store, flashing, play } = renderTint();
    act(() => store.getState().setSpeed(60));
    play(25);

    act(() => store.getState().seek(31));

    expect(flashing()).toBe(false);
  });

  it('does not flash going back before the period', () => {
    const { flashing, play, step } = renderTint();
    play(35);
    step(29.9);
    expect(flashing()).toBe(false);
  });

  it('does not flash into the chequered flag, or from green to Safety Car', () => {
    const { flashing, play, step } = renderTint();
    play(19.9);
    step(20.1);
    expect(flashing()).toBe(false);
  });

  it('does not flash into the chequered flag', () => {
    const { flashing, play, step } = renderTint([]);
    play(79.9);
    step(80.1);
    expect(flashing()).toBe(false);
  });

  it('is cancelled when a new period starts during it', () => {
    const { flashing, play, step } = renderTint([
      [200, 300, 'sc'],
      [305, 400, 'red']
    ]);
    play(29.8);
    step(30.05);
    expect(flashing()).toBe(true);

    step(30.55);

    expect(flashing()).toBe(false);
  });
});
