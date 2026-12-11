// @vitest-environment node
import { decodeTimeline, towerAt } from '~/lib/replay';
import { createReplayStore } from './replayStore';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

const timeline = decodeTimeline(sampleTimeline);

const setup = () => {
  const store = createReplayStore({ timeline });
  const { clock } = store.getState();
  const setClock = vi.spyOn(clock, 'set');
  return { store, clock, setClock };
};

describe('createReplayStore', () => {
  it('opens paused on the grid at 1×, interval mode, nothing highlighted', () => {
    const { store, clock } = setup();

    expect(store.getState()).toMatchObject({
      playing: false,
      speed: 1,
      gapMode: 'interval',
      highlighted: null,
      pinned: null,
      ended: false,
      jumped: false,
      tower: towerAt(timeline, 0)
    });
    expect(clock.get()).toBe(0);
  });

  it('toggles between playing and paused', () => {
    const { store } = setup();

    store.getState().toggle();
    expect(store.getState().playing).toBe(true);
    store.getState().toggle();
    expect(store.getState().playing).toBe(false);
    store.getState().play();
    store.getState().pause();
    expect(store.getState().playing).toBe(false);
  });

  it('sets the speed and steps through the speeds, stopping at 1× and 60×', () => {
    const { store } = setup();
    const { setSpeed, stepSpeed } = store.getState();

    expect(store.getState().speed).toBe(1);
    setSpeed(10);
    stepSpeed(1);
    expect(store.getState().speed).toBe(30);
    stepSpeed(1);
    stepSpeed(1);
    expect(store.getState().speed).toBe(60);
    setSpeed(2);
    stepSpeed(-1);
    expect(store.getState().speed).toBe(1);
    stepSpeed(-1);
    expect(store.getState().speed).toBe(1);
  });

  it('seeks the clock, clamped to the replay, and shows that moment at once', () => {
    const { store, setClock } = setup();
    const { seek } = store.getState();

    seek(52);
    expect(setClock).toHaveBeenLastCalledWith(52);
    expect(store.getState().tower).toEqual(towerAt(timeline, 52));
    seek(-5);
    expect(setClock).toHaveBeenLastCalledWith(0);
    seek(500);
    expect(setClock).toHaveBeenLastCalledWith(100);
  });

  it('seeks back and forwards from the current time, clamped', () => {
    const { store, setClock } = setup();
    const { seek, seekBy } = store.getState();

    seek(40);
    seekBy(10);
    expect(setClock).toHaveBeenLastCalledWith(50);
    seekBy(-10);
    expect(setClock).toHaveBeenLastCalledWith(40);
    seek(3);
    seekBy(-10);
    expect(setClock).toHaveBeenLastCalledWith(0);
  });

  it('marks seeks of more than 30 s as jumps', () => {
    const { store } = setup();
    const { seek } = store.getState();

    seek(30);
    expect(store.getState().jumped).toBe(false);
    seek(61);
    expect(store.getState().jumped).toBe(true);
    seek(55);
    expect(store.getState().jumped).toBe(false);
  });

  it('ends and stops when a seek reaches the end, and carries on from an earlier seek', () => {
    const { store } = setup();
    const { play, seek } = store.getState();

    play();
    seek(20);
    expect(store.getState()).toMatchObject({ playing: true, ended: false });
    seek(100);
    expect(store.getState()).toMatchObject({ playing: false, ended: true });
    seek(90);
    expect(store.getState().ended).toBe(false);
  });

  it("seeks to the next lap's start, or the end after the last lap", () => {
    const { store, clock, setClock } = setup();
    const { seekLap } = store.getState();

    seekLap(1);
    expect(setClock).toHaveBeenLastCalledWith(10);
    seekLap(1);
    expect(setClock).toHaveBeenLastCalledWith(40);
    clock.set(75);
    seekLap(1);
    expect(setClock).toHaveBeenLastCalledWith(100);
  });

  it("seeks back to the current lap's start, or the lap before near its start", () => {
    const { store, clock, setClock } = setup();
    const { seekLap } = store.getState();

    clock.set(55);
    seekLap(-1);
    expect(setClock).toHaveBeenLastCalledWith(40);
    seekLap(-1);
    expect(setClock).toHaveBeenLastCalledWith(10);
    seekLap(-1);
    expect(setClock).toHaveBeenLastCalledWith(0);
    seekLap(-1);
    expect(setClock).toHaveBeenLastCalledWith(0);
  });

  it('restarts from the grid and plays', () => {
    const { store, setClock } = setup();
    store.getState().seek(100);

    store.getState().restart();

    expect(setClock).toHaveBeenLastCalledWith(0);
    expect(store.getState()).toMatchObject({
      playing: true,
      ended: false,
      tower: towerAt(timeline, 0)
    });
  });

  it('plays from the start when it has ended', () => {
    const { store, setClock } = setup();
    store.getState().finish();

    store.getState().toggle();

    expect(setClock).toHaveBeenLastCalledWith(0);
    expect(store.getState()).toMatchObject({ playing: true, ended: false });
  });

  it('finishes at the end: stopped, with the classification', () => {
    const { store, setClock } = setup();
    store.getState().play();

    store.getState().finish();

    expect(setClock).toHaveBeenLastCalledWith(100);
    expect(store.getState()).toMatchObject({
      playing: false,
      ended: true,
      tower: towerAt(timeline, 100)
    });
  });

  it('resets to how the page opened', () => {
    const { store, setClock } = setup();
    const state = store.getState();
    state.setSpeed(60);
    state.setGapMode('leader');
    state.togglePin(3);
    state.highlight(2);
    state.seek(70);
    state.play();

    store.getState().reset();

    expect(setClock).toHaveBeenLastCalledWith(0);
    expect(store.getState()).toMatchObject({
      playing: false,
      speed: 1,
      gapMode: 'interval',
      highlighted: null,
      pinned: null,
      ended: false,
      jumped: true,
      tower: towerAt(timeline, 0)
    });
  });

  it('switches the gap mode', () => {
    const { store } = setup();

    store.getState().setGapMode('leader');

    expect(store.getState().gapMode).toBe('leader');
  });

  it('highlights, pins, unpins with a second click and with unpin', () => {
    const { store } = setup();
    const { highlight, togglePin, unpin } = store.getState();

    highlight(3);
    expect(store.getState().highlighted).toBe(3);
    highlight(null);
    expect(store.getState().highlighted).toBeNull();
    togglePin(3);
    expect(store.getState().pinned).toBe(3);
    togglePin(4);
    expect(store.getState().pinned).toBe(4);
    togglePin(4);
    expect(store.getState().pinned).toBeNull();
    togglePin(1);
    unpin();
    expect(store.getState().pinned).toBeNull();
  });

  describe('syncTower', () => {
    it("doesn't update the store when nothing visible changed", () => {
      const { store } = setup();
      const listener = vi.fn();
      store.subscribe(listener);

      store.getState().syncTower(towerAt(timeline, 0.2));
      store.getState().syncTower(towerAt(timeline, 0.9));

      expect(listener).not.toHaveBeenCalled();
    });

    it('updates when the view changes, keeping the rows that stayed the same', () => {
      const { store } = setup();
      const before = store.getState().tower;
      const listener = vi.fn();
      store.subscribe(listener);

      // Only the race clock moves
      store.getState().syncTower(towerAt(timeline, 1));
      const clockOnly = store.getState().tower;
      expect(listener).toHaveBeenCalledTimes(1);
      expect(clockOnly.clock).toBe(-9);
      expect(clockOnly.rows).toBe(before.rows);

      // Gaps arrive for cars 2-4; the leader's row is unchanged
      store.getState().syncTower(towerAt(timeline, 4));
      const gaps = store.getState().tower;
      expect(gaps.rows).not.toBe(before.rows);
      expect(gaps.rows[0]).toBe(before.rows[0]);
      expect(gaps.rows[1]).not.toBe(before.rows[1]);
    });

    it('updates when a sector ends or the weather reading changes, and only then', () => {
      const { store } = setup();
      store.getState().seek(19);
      const listener = vi.fn();
      store.subscribe(listener);

      // Car 1's S1 ends at 20 s: the clock and the count both move
      store.getState().syncTower(towerAt(timeline, 20));
      expect(store.getState().tower.sectorsShown).toBe(1);

      // Same second, same sectors, same reading: nothing to tell anyone
      listener.mockClear();
      store.getState().syncTower(towerAt(timeline, 20.4));
      expect(listener).not.toHaveBeenCalled();

      // A view where only the count changed still reaches the store
      const current = store.getState().tower;
      store.getState().syncTower({ ...current, sectorsShown: 2 });
      expect(store.getState().tower.sectorsShown).toBe(2);
      store.getState().syncTower({ ...store.getState().tower, weather: 1 });
      expect(store.getState().tower.weather).toBe(1);
      expect(store.getState().tower.rows).toBe(current.rows);
    });

    it('works out the sectors and the reading on a seek, back as well as forward', () => {
      const { store } = setup();

      store.getState().seek(65);
      expect(store.getState().tower).toMatchObject({ sectorsShown: 15, weather: 1 });
      store.getState().seek(30);
      expect(store.getState().tower).toMatchObject({ sectorsShown: 3, weather: 0 });
    });

    it('clears the jump mark on the next change', () => {
      const { store } = setup();
      store.getState().seek(60);

      store.getState().syncTower(towerAt(timeline, 61));

      expect(store.getState().jumped).toBe(false);
    });
  });

  describe('scrubbing and the reported moment', () => {
    it('reports the moment it was grabbed, and lets playback start again if never released', () => {
      const { store, clock } = setup();
      store.getState().play();
      clock.set(42);

      store.getState().grab();
      expect(store.getState()).toMatchObject({ scrubbing: true, reported: { time: 42 } });

      store.getState().play();
      expect(store.getState().scrubbing).toBe(false);

      store.getState().grab();
      store.getState().restart();
      expect(store.getState()).toMatchObject({ scrubbing: false, reported: { time: 0 } });
    });

    it('reports the end, the start again, and the grid after a reset', () => {
      const { store } = setup();
      store.getState().finish();
      expect(store.getState().reported.time).toBe(timeline.duration);

      store.getState().play();
      expect(store.getState().reported.time).toBe(0);

      store.getState().seek(55);
      store.getState().grab();
      store.getState().reset();
      expect(store.getState()).toMatchObject({ scrubbing: false, reported: { time: 0 } });
    });
  });
});

describe('seekId', () => {
  type Actions = ReturnType<ReturnType<typeof createReplayStore>['getState']>;
  const cases: { name: string; run: (state: Actions) => void; bumps: boolean; ended?: boolean }[] =
    [
      { name: 'seek', run: s => s.seek(30), bumps: true },
      { name: 'seekBy', run: s => s.seekBy(10), bumps: true },
      { name: 'seekLap', run: s => s.seekLap(1), bumps: true },
      { name: 'restart', run: s => s.restart(), bumps: true },
      { name: 'play when ended', run: s => s.play(), bumps: true, ended: true },
      { name: 'reset', run: s => s.reset(), bumps: true },
      { name: 'play mid-race', run: s => s.play(), bumps: false },
      { name: 'pause', run: s => s.pause(), bumps: false },
      { name: 'setSpeed', run: s => s.setSpeed(30), bumps: false },
      { name: 'grab', run: s => s.grab(), bumps: false },
      { name: 'release', run: s => s.release(), bumps: false },
      { name: 'syncTower', run: s => s.syncTower(towerAt(timeline, 5)), bumps: false },
      { name: 'finish', run: s => s.finish(), bumps: false }
    ];

  it.each(cases)('$name: bumps is $bumps', ({ run, bumps, ended }) => {
    const { store } = setup();
    if (ended) store.getState().finish();
    const before = store.getState().seekId;

    run(store.getState());

    expect(store.getState().seekId).toBe(bumps ? before + 1 : before);
  });

  it('is bumped before the clock moves, so a clock listener sees it', () => {
    const { store, clock } = setup();
    const seen: number[] = [];
    clock.on('change', () => seen.push(store.getState().seekId));

    store.getState().seek(30);

    expect(seen).toEqual([1]);
  });
});
