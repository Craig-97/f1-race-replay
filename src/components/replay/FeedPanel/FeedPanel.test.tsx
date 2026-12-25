import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { setSoundMuted } from '~/lib/preferences';
import { decodeTimeline, ReplayTimeline } from '~/lib/replay';
import { ReplayStore, ReplayStoreProvider, useReplayStoreApi } from '~/state/replay';
import { ReplayStage } from '../ReplayStage';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

/* The whole replay: feed, cards, radio, moments and shortcuts. Events every few seconds */
const renderStage = (changes: Partial<ReplayTimeline> = {}) => {
  let store: ReplayStore | undefined;
  const Capture = () => {
    store = useReplayStoreApi();
    return null;
  };
  const timeline = decodeTimeline({ ...sampleTimeline, ...changes });
  const view = render(
    <ReplayStoreProvider timeline={timeline}>
      <Capture />
      <ReplayStage header={<h1>Replay</h1>} raceName="Test GP" />
    </ReplayStoreProvider>
  );
  return { store: store!, unmount: view.unmount };
};

const feed = () => screen.queryByRole('region', { name: 'Race feed' });
const feedButton = () => screen.getByRole('button', { name: 'Race feed' });
const rows = () => within(feed()!).queryAllByRole('listitem');

/* As a frame of playback: the clock moves on with no seek */
const playTo = (store: ReplayStore, time: number) => act(() => store.getState().clock.set(time));

// The cards' and panels' code loads after the replay: have it here for every test, in any order
beforeAll(async () => {
  const { unmount } = renderStage();
  await vi.dynamicImportSettled();
  await act(async () => undefined);
  unmount();
});

beforeEach(() => {
  localStorage.clear();
  setSoundMuted(false);
});

afterEach(() => vi.useRealTimers());

describe('FeedPanel', () => {
  it('shows what has happened, newest first, and nothing from later', async () => {
    const { store } = renderStage();
    await userEvent.click(feedButton());
    // Its code loads after the replay
    expect(await screen.findByRole('region', { name: 'Race feed' })).toHaveTextContent(
      'Nothing has happened yet.'
    );

    act(() => store.getState().seek(50));
    const seen = store.getState().feed.filter(event => event.time <= 50);
    expect(rows()).toHaveLength(seen.length);
    expect(rows()[0]).toHaveTextContent(seen.at(-1)!.text);
    expect(rows().at(-1)).toHaveTextContent(seen[0].text);

    act(() => store.getState().seek(0));
    expect(rows()).toHaveLength(0);
  });

  it('filters by kind, and keeps the filter while closed', async () => {
    const { store } = renderStage();
    act(() => store.getState().seek(100));
    await userEvent.click(feedButton());

    await userEvent.click(await screen.findByRole('radio', { name: 'Radio' }));
    expect(rows()).toHaveLength(2);
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(feed()).not.toBeInTheDocument();
    await userEvent.click(feedButton());
    expect(screen.getByRole('radio', { name: 'Radio' })).toBeChecked();
  });

  it('takes the driver panel’s place, and gives it back', async () => {
    const { store } = renderStage();
    await userEvent.click(screen.getByRole('button', { name: /Driver 2/ }));
    await userEvent.click(feedButton());
    expect(store.getState().pinned).toBeNull();
    expect(feed()).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /Driver 2/ }));
    expect(feed()).not.toBeInTheDocument();
    expect(feedButton()).toHaveAttribute('aria-expanded', 'false');
  });

  it('opens and closes with F, taking focus and giving it back', async () => {
    renderStage();
    const user = userEvent.setup();
    await user.keyboard('f');
    expect(feed()).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
    await user.keyboard('f');
    expect(feed()).not.toBeInTheDocument();
    expect(feedButton()).toHaveFocus();
    await user.keyboard('f{Escape}');
    expect(feed()).not.toBeInTheDocument();
    expect(feedButton()).toHaveFocus();
  });

  it('has no auto-play switch in a race without radio', async () => {
    renderStage({ radio: [] });
    await userEvent.click(feedButton());
    expect(await screen.findByRole('switch', { name: 'Pop-up cards' })).toBeInTheDocument();
    expect(screen.queryByRole('switch', { name: 'Auto-play radio' })).not.toBeInTheDocument();
  });
});

describe('EventCard', () => {
  it('shows an event as the replay plays through it, then leaves', async () => {
    // Real frames throughout: one asked for on a fake clock would be lost, and stop all animation
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const { store } = renderStage();
    act(() => store.getState().seek(49));
    act(() => store.getState().play());
    playTo(store, 50);
    expect(screen.getByText('D2 is out of the race')).toBeInTheDocument();
    expect(screen.getByText('On track')).toBeInTheDocument();

    await act(() => vi.advanceTimersByTimeAsync(4900));
    expect(screen.getByText('D2 is out of the race')).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(200));
    // It fades out on real frames
    vi.useRealTimers();
    await waitFor(() =>
      expect(screen.queryByText('D2 is out of the race')).not.toBeInTheDocument()
    );
  });

  it('shows the final lap over a flag that has only just come up', () => {
    // A flag at 95 s and a race whose last lap, the 10th, starts at 95.5 s
    const starts = Array.from({ length: 10 }, (_, index) => 100 + index * 95);
    const { store } = renderStage({
      totalLaps: 10,
      chequered: 990,
      laps: { ...sampleTimeline.laps, 1: starts },
      raceControl: [[950, 'SAFETY CAR DEPLOYED']]
    });
    act(() => store.getState().seek(94.9));
    act(() => store.getState().play());
    playTo(store, 95);
    playTo(store, 95.5);
    expect(screen.getByText('Final lap')).toBeInTheDocument();
  });

  it('shows nothing for what a seek skips', () => {
    const { store } = renderStage();
    act(() => store.getState().seek(60));
    expect(screen.queryByText('D2 is out of the race')).not.toBeInTheDocument();
    expect(store.getState().radio).toBeNull();
  });

  /* The card's own text: the feed has its events in a list */
  const cards = () =>
    screen.queryAllByText('D2 is out of the race').filter(text => !text.closest('li'));

  it('shows none while the race feed is open, and clears one that is up', async () => {
    const { store } = renderStage();
    act(() => store.getState().seek(49));
    act(() => store.getState().play());
    playTo(store, 50);
    expect(cards()).toHaveLength(1);

    await userEvent.click(feedButton());
    await waitFor(() => expect(cards()).toHaveLength(0));

    act(() => store.getState().seek(49));
    playTo(store, 50);
    expect(cards()).toHaveLength(0);
    // Closing the feed doesn't bring back what went by
    await userEvent.click(feedButton());
    expect(cards()).toHaveLength(0);
  });

  it('shows none with "Pop-up cards" off, which is remembered, but still what is coming up', async () => {
    const { store } = renderStage({ overtakes: [] });
    await userEvent.click(feedButton());
    const popUps = await screen.findByRole('switch', { name: 'Pop-up cards' });
    expect(popUps).toBeChecked();
    await userEvent.click(popUps);
    expect(popUps).not.toBeChecked();
    expect(localStorage.getItem('f1-replay.pop-up-cards.v1')).toBe('off');

    // A jump with the feed open says nothing over the map
    act(() => store.getState().seekMoment(1));
    expect(screen.queryByText('Coming up')).not.toBeInTheDocument();
    await userEvent.click(feedButton());
    expect(screen.getByText('Coming up')).toBeInTheDocument();

    act(() => store.getState().seek(49));
    act(() => store.getState().play());
    playTo(store, 50);
    expect(cards()).toHaveLength(0);

    await userEvent.click(feedButton());
    await userEvent.click(screen.getByRole('switch', { name: 'Pop-up cards' }));
    expect(localStorage.getItem('f1-replay.pop-up-cards.v1')).toBe('on');
  });

  it('still auto-plays radio with the cards off', async () => {
    localStorage.setItem('f1-replay.pop-up-cards.v1', 'off');
    window.dispatchEvent(new StorageEvent('storage', { key: 'f1-replay.pop-up-cards.v1' }));
    const { store } = renderStage();
    act(() => store.getState().seek(34.9));
    act(() => store.getState().play());
    playTo(store, 35);
    expect(store.getState().radio).not.toBeNull();
    expect(screen.queryByRole('button', { name: 'Stop D1 radio' })).not.toBeInTheDocument();
    localStorage.clear();
    window.dispatchEvent(new StorageEvent('storage', { key: 'f1-replay.pop-up-cards.v1' }));
  });
});

describe('team radio', () => {
  /* Playing from just before car 1's clip at 35 s */
  const beforeClip = (changes?: Partial<ReplayTimeline>) => {
    const view = renderStage(changes);
    act(() => view.store.getState().seek(34.9));
    act(() => view.store.getState().play());
    return view;
  };
  const playing = (store: ReplayStore) => {
    const { radio, feed: events } = store.getState();
    return events.find(event => event.id === radio)?.driver ?? null;
  };

  it('plays by itself as the replay reaches it at 1× and 2×', () => {
    const { store } = beforeClip();
    act(() => store.getState().setSpeed(2));
    playTo(store, 35);
    expect(playing(store)).toBe(1);
    expect(screen.getByRole('button', { name: 'Stop D1 radio' })).toBeInTheDocument();
  });

  it.each([
    ['at 5×', (store: ReplayStore) => store.getState().setSpeed(5)],
    ['while muted', () => setSoundMuted(true)],
    ['while paused', (store: ReplayStore) => store.getState().pause()],
    ['while scrubbing', (store: ReplayStore) => store.getState().grab()]
  ])('does not play by itself %s', (_when, set) => {
    const { store } = beforeClip();
    act(() => set(store));
    playTo(store, 35);
    expect(playing(store)).toBeNull();
  });

  it('keeps the clip’s card, with its Stop button, until the clip ends', async () => {
    const clock = vi.spyOn(performance, 'now');
    // A pass 5 s after the clip starts
    const { store } = beforeClip({ overtakes: [[400, 3, 2, 2]] });
    await vi.dynamicImportSettled();
    clock.mockReturnValue(0);
    playTo(store, 35);
    const stop = await screen.findByRole('button', { name: 'Stop D1 radio' });
    act(() => stop.focus());

    clock.mockReturnValue(5000);
    playTo(store, 40);
    expect(screen.queryByText('On track')).not.toBeInTheDocument();
    expect(stop).toHaveFocus();
    clock.mockRestore();
  });

  it('hands focus on when a bigger event takes the card’s place', () => {
    const { store } = beforeClip();
    playTo(store, 35);
    act(() => screen.getByRole('button', { name: 'Stop D1 radio' }).focus());
    playTo(store, 50);
    expect(store.getState().playButtonRef.current).toHaveFocus();
    // The old card, still fading out, can't take it back
    expect(screen.queryByRole('button', { name: 'Stop D1 radio' })?.closest('[inert]')).not.toBe(
      null
    );
  });

  it('does not play by itself with auto-play off, which is remembered', async () => {
    const { store } = beforeClip();
    await userEvent.click(feedButton());
    const autoPlay = screen.getByRole('switch', { name: 'Auto-play radio' });
    expect(autoPlay).toBeChecked();
    await userEvent.click(autoPlay);
    expect(autoPlay).not.toBeChecked();
    expect(localStorage.getItem('f1-replay.radio-auto-play.v1')).toBe('off');
    act(() => store.getState().seek(34.9));
    playTo(store, 35);
    expect(playing(store)).toBeNull();
    await userEvent.click(autoPlay);
  });

  it.each([
    ['a pause', (store: ReplayStore) => store.getState().pause()],
    ['a seek', (store: ReplayStore) => store.getState().seekBy(10)],
    ['the scrubber', (store: ReplayStore) => store.getState().grab()],
    ['muting', () => setSoundMuted(true)],
    ['a faster speed', (store: ReplayStore) => store.getState().setSpeed(10)]
  ])('stops on %s', (_what, interrupt) => {
    const { store } = beforeClip();
    playTo(store, 35);
    expect(playing(store)).toBe(1);
    act(() => interrupt(store));
    expect(playing(store)).toBeNull();
  });

  it('keeps playing from 1× to 2×', () => {
    const { store } = beforeClip();
    playTo(store, 35);
    act(() => store.getState().setSpeed(2));
    expect(playing(store)).toBe(1);
  });

  it('lets go of the audio when the page is left', () => {
    const pause = vi.spyOn(HTMLMediaElement.prototype, 'pause');
    const { store, unmount } = beforeClip();
    playTo(store, 35);
    pause.mockClear();
    unmount();
    expect(pause).toHaveBeenCalled();
    pause.mockRestore();
  });

  it('plays from the feed while paused, and says when a clip won’t play', async () => {
    const { store } = renderStage();
    act(() => store.getState().seek(40));
    await userEvent.click(feedButton());
    await userEvent.click(screen.getByRole('button', { name: 'Play D1 radio' }));
    expect(playing(store)).toBe(1);
    await userEvent.click(screen.getByRole('button', { name: 'Stop D1 radio' }));
    expect(playing(store)).toBeNull();

    const play = vi
      .spyOn(HTMLMediaElement.prototype, 'play')
      .mockRejectedValue(new DOMException('', 'NotSupportedError'));
    await userEvent.click(screen.getByRole('button', { name: 'Play D1 radio' }));
    expect(await screen.findByText('Couldn’t play it')).toBeInTheDocument();
    play.mockRestore();
  });
});

describe('key moments', () => {
  it('jumps with the buttons and with N and P, saying what is coming up', async () => {
    const { store } = renderStage({ overtakes: [] });
    const { clock } = store.getState();
    const user = userEvent.setup();
    const previous = screen.getByRole('button', { name: 'Previous moment' });
    const next = screen.getByRole('button', { name: 'Next moment' });
    expect(previous).toHaveAttribute('aria-disabled', 'true');

    await user.click(next);
    expect(clock.get()).toBe(15);
    expect(screen.getByText('Coming up')).toBeInTheDocument();
    expect(screen.getAllByText('Safety Car').length).toBeGreaterThanOrEqual(2);
    await user.keyboard('n');
    expect(clock.get()).toBe(40);
    expect(next).toHaveAttribute('aria-disabled', 'true');
    await user.keyboard('N');
    expect(clock.get()).toBe(40);
    await user.keyboard('p');
    expect(clock.get()).toBe(15);

    act(() => store.getState().seekBy(1));
    await waitFor(() => expect(screen.queryByText('Coming up')).not.toBeInTheDocument());
  });

  it('goes back past the moment just jumped to, however fast it plays', () => {
    const { store } = renderStage({ overtakes: [] });
    act(() => store.getState().seek(60));
    act(() => store.getState().setSpeed(60));
    act(() => store.getState().play());
    act(() => store.getState().seekMoment(-1));
    expect(store.getState().clock.get()).toBe(40);
    // A twentieth of a second later
    playTo(store, 43);
    act(() => store.getState().seekMoment(-1));
    expect(store.getState().clock.get()).toBe(15);
  });

  it('marks each on the timeline', () => {
    const { store } = renderStage();
    expect(document.querySelectorAll('[data-moment]')).toHaveLength(
      store.getState().moments.length
    );
  });

  it('has no buttons in a race without any', () => {
    renderStage({ overtakes: [], pits: [], trackStatus: [], classification: [] });
    expect(screen.queryByRole('button', { name: 'Next moment' })).not.toBeInTheDocument();
  });
});
