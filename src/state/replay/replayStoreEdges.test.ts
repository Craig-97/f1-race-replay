import { decodeTimeline } from '~/lib/replay';
import { createReplayStore } from './replayStore';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

// 100 s long, laps start at 10, 40 and 70 s
const timeline = decodeTimeline(sampleTimeline);
const newStore = () => createReplayStore({ timeline });

describe('createReplayStore edges', () => {
  it('stays ended and paused when the speed changes at the end, then replays at that speed', () => {
    const store = newStore();
    store.getState().seek(100);

    store.getState().setSpeed(60);
    store.getState().stepSpeed(-1);

    expect(store.getState()).toMatchObject({ ended: true, playing: false, speed: 30 });
    expect(store.getState().clock.get()).toBe(100);

    store.getState().play();

    expect(store.getState()).toMatchObject({ ended: false, playing: true, speed: 30 });
    expect(store.getState().clock.get()).toBe(0);
  });

  it('keeps playing when seeking to exactly the start', () => {
    const store = newStore();
    store.getState().seek(55);
    store.getState().play();

    store.getState().seek(0);

    expect(store.getState()).toMatchObject({ playing: true, ended: false });
    expect(store.getState().tower.clock).toBe(-10);
  });

  it('stops at the end when a step carries playback past it', () => {
    const store = newStore();
    store.getState().seek(95);
    store.getState().play();

    store.getState().seekBy(10);

    expect(store.getState().clock.get()).toBe(100);
    expect(store.getState()).toMatchObject({ playing: false, ended: true });
  });

  it('goes from the very end back to the last lap’s start, and from there to the end again', () => {
    const store = newStore();
    store.getState().seek(100);

    store.getState().seekLap(-1);
    expect(store.getState().clock.get()).toBe(70);
    expect(store.getState().ended).toBe(false);

    store.getState().seekLap(1);
    expect(store.getState().clock.get()).toBe(100);
    expect(store.getState().ended).toBe(true);
  });

  it('goes back to the start from the first lap, and not past it', () => {
    const store = newStore();
    store.getState().seek(25);

    store.getState().seekLap(-1);
    expect(store.getState().clock.get()).toBe(10);
    store.getState().seekLap(-1);
    expect(store.getState().clock.get()).toBe(0);
    store.getState().seekLap(-1);
    store.getState().seekBy(-10);
    expect(store.getState().clock.get()).toBe(0);
  });

  it('clears a pin and a highlight when reset, and starts the next visit on the grid', () => {
    const store = newStore();
    store.getState().togglePin(2);
    store.getState().highlight(3);
    store.getState().setGapMode('leader');
    store.getState().seek(100);

    store.getState().reset();

    expect(store.getState()).toMatchObject({
      pinned: null,
      highlighted: null,
      gapMode: 'interval',
      ended: false,
      playing: false
    });
    expect(store.getState().tower.rows.map(row => row.driver)).toEqual([1, 2, 3, 4]);
  });
});
