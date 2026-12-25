import { createStore } from 'zustand/vanilla';
import { motionValue, MotionValue } from 'motion/react';
import {
  DecodedTimeline,
  FeedEvent,
  Moment,
  momentFrom,
  momentStart,
  RACE_SESSION,
  SessionKind,
  TowerRow,
  TowerView
} from '~/lib/replay';

export const SPEEDS = [1, 2, 5, 10, 30, 60] as const;

/* Seconds ← / → seek by */
export const SEEK_STEP = 10;

export type Speed = (typeof SPEEDS)[number];

/*
 * What the tower's timing column shows. `tyres` (laps on them) and `places` (against the grid) are
 * a race's only, `time` (the best lap time) qualifying's
 */
export type GapMode = 'interval' | 'leader' | 'tyres' | 'places' | 'time';

/* A seek further than this (seconds) moves the tower rows without layout animation */
const JUMP_SECONDS = 30;

/* "Previous moment" this soon (ms) after a jump to one goes to the moment before it */
const JUMP_AGAIN = 2000;

/* Shift + ← within this many seconds of a lap's start goes to the lap before */
const LAP_START_GRACE = 1;

export interface ReplayState {
  /* Set once at creation, never replaced */
  timeline: DecodedTimeline;
  /* Every event of the race feed and the key moments, oldest first. Set once, as `timeline` */
  feed: FeedEvent[];
  moments: Moment[];
  /* Where Shift + ← / → goes, and the scrubber's ticks: seconds, oldest first. Set once */
  stops: number[];
  /* How the kind of session being played works. Set once, as `timeline` */
  session: SessionKind;
  /*
   * Replay time in seconds from t0, advanced every frame by `useReplayClock`. A motion value,
   * not state: the map reads it without React rendering. Set once at creation, never replaced.
   */
  clock: MotionValue<number>;
  /* The furthest `clock` has been, by playing or a jump, since the page opened */
  reached: MotionValue<number>;
  /*
   * The Play / Pause button under the map, for handing focus to it. Set once at creation; React
   * fills it in while the button is mounted.
   */
  playButtonRef: { current: HTMLButtonElement | null };
  playing: boolean;
  speed: Speed;
  gapMode: GapMode;
  /* The car under the pointer or focus in the tower */
  highlighted: number | null;
  /* The car clicked in the tower, whose driver panel is open */
  pinned: number | null;
  /* The last car pinned was pinned from the keyboard: the driver panel takes focus */
  pinnedByKeyboard: boolean;
  /* The race feed is open, in the driver panel's place: opening one closes the other */
  feedOpen: boolean;
  /* The feed was opened from the keyboard: it takes focus */
  feedByKeyboard: boolean;
  /* The team radio clip that is playing (its feed event's id) */
  radio: string | null;
  /* The last clip that wouldn't play, until another is tried */
  radioFailed: string | null;
  /* The key moment just jumped to, until the clock moves some other way or plays past it */
  comingUp: Moment | null;
  /* Playback reached the end */
  ended: boolean;
  /*
   * The tower, lap, track status, race clock, sectors shown and weather reading, refreshed 4
   * times a second while playing
   */
  tower: TowerView;
  /* The last tower change was a long seek: rows jump instead of animating */
  jumped: boolean;
  /*
   * The moment the scrubber reports: moved by a seek, a pause, the end or a reset, never by
   * playback, so a screen reader on it isn't talked at while the replay runs
   */
  reported: { time: number; text: string };
  /* The pointer is holding the scrubber: the clock waits, even while `playing` */
  scrubbing: boolean;
  /*
   * Counts the moves of the clock that weren't playback (a seek, a lap jump, a restart or a
   * reset), bumped just before the clock moves, so a clock listener can tell them from a frame
   */
  seekId: number;
  play: () => void;
  pause: () => void;
  toggle: () => void;
  setSpeed: (speed: Speed) => void;
  /* One step along `SPEEDS`, stopping at 1× and 60× */
  stepSpeed: (direction: 1 | -1) => void;
  seek: (time: number) => void;
  /* Forwards (positive) or back from the current time */
  seekBy: (seconds: number) => void;
  /* To the next lap's start, or the current lap's (the previous one's near its start) */
  seekLap: (direction: 1 | -1) => void;
  /* To shortly before the next key moment, or the previous one; stays put when there is none */
  seekMoment: (direction: 1 | -1) => void;
  /* The pointer takes hold of the scrubber, and lets go of it */
  grab: () => void;
  release: () => void;
  setGapMode: (mode: GapMode) => void;
  highlight: (driver: number | null) => void;
  /* Pins the car and opens its driver panel, or closes it when it's already pinned */
  togglePin: (driver: number, options?: { keyboard?: boolean }) => void;
  /*
   * With a car pinned, pins the one ahead (-1) or behind (1) in the tower instead, stopping at
   * either end. Focus stays where it is.
   */
  pinNeighbour: (direction: 1 | -1) => void;
  unpin: () => void;
  /* Opens the race feed (closing the driver panel), or closes it */
  toggleFeed: (options?: { keyboard?: boolean }) => void;
  playRadio: (id: string) => void;
  stopRadio: () => void;
  /* The clip that was playing couldn't be played */
  failRadio: () => void;
  /* Back to the grid and play */
  restart: () => void;
  /* The clock reached the end: stop there */
  finish: () => void;
  /* Everything back to how the page opened (paused on the grid at 1×), for leaving the page */
  reset: () => void;
  /* A new tower view from the clock; ignored unless something visible changed */
  syncTower: (view: TowerView) => void;
}

const sameGap = (a: TowerRow['gap'], b: TowerRow['gap']) => {
  if (a === null || b === null) return a === b;
  if ('laps' in a) return 'laps' in b && a.laps === b.laps;
  return 'seconds' in b && a.seconds === b.seconds;
};

const sameRow = (a: TowerRow | undefined, b: TowerRow) =>
  a !== undefined &&
  a.driver === b.driver &&
  a.position === b.position &&
  a.compound === b.compound &&
  a.status === b.status &&
  a.best === b.best &&
  a.eliminated === b.eliminated &&
  a.tyreAge === b.tyreAge &&
  a.places === b.places &&
  a.penalty === b.penalty &&
  a.investigated === b.investigated &&
  a.fastest === b.fastest &&
  sameGap(a.gap, b.gap) &&
  sameGap(a.interval, b.interval);

/*
 * The new view, reusing the current rows (and the current view) where nothing changed, so
 * components that select them don't re-render
 */
const shareTower = (current: TowerView, next: TowerView) => {
  const previous = new Map(current.rows.map(row => [row.driver, row]));
  const rows = next.rows.map(row => {
    const old = previous.get(row.driver);
    return sameRow(old, row) ? old! : row;
  });
  const sameRows =
    rows.length === current.rows.length && rows.every((row, index) => row === current.rows[index]);
  if (
    sameRows &&
    next.lap === current.lap &&
    next.trackStatus === current.trackStatus &&
    next.clock === current.clock &&
    next.part === current.part &&
    next.left === current.left &&
    next.sectorsShown === current.sectorsShown &&
    next.weather === current.weather
  ) {
    return current;
  }
  return { ...next, rows: sameRows ? current.rows : rows };
};

const clamp = (time: number, duration: number) => Math.min(Math.max(time, 0), duration);

/* Where Shift + ← / → goes from `time`: a race's lap starts (the leader's), qualifying's parts */
const stopTarget = (starts: number[], { time, direction }: { time: number; direction: 1 | -1 }) => {
  if (direction === 1) return starts.find(start => start > time) ?? Infinity;
  return starts.findLast(start => start < time - LAP_START_GRACE) ?? 0;
};

/*
 * One replay's player state. Created per mount by `ReplayStoreProvider`, never at module level:
 * the server would share it between requests.
 */
export const createReplayStore = ({
  timeline,
  session = RACE_SESSION
}: {
  timeline: DecodedTimeline;
  session?: SessionKind;
}) =>
  createStore<ReplayState>()((set, get) => {
    const towerNow = (time: number) => session.towerAt(timeline, time);
    const momentOf = (tower: TowerView, time: number) => ({
      time,
      text: session.describe(timeline, tower)
    });
    const clock = motionValue(0);
    const reached = motionValue(0);
    clock.on('change', time => reached.set(Math.max(reached.get(), time)));

    const markSeek = () => set(s => ({ seekId: s.seekId + 1 }));

    /* The last jump to a key moment */
    let lastJump: { start: number; at: number; seekId: number } | null = null;

    /* Moves the clock and shows that moment straight away, on the way to a key moment or not */
    const jumpTo = (time: number, { comingUp = null }: { comingUp?: Moment | null } = {}) => {
      const target = clamp(time, timeline.duration);
      const from = clock.get();
      markSeek();
      clock.set(target);
      const ended = target >= timeline.duration;
      set(s => {
        const tower = shareTower(s.tower, towerNow(target));
        return {
          tower,
          reported: momentOf(tower, target),
          jumped: Math.abs(target - from) > JUMP_SECONDS,
          ended,
          comingUp,
          playing: s.playing && !ended
        };
      });
    };

    /* Shows and reports wherever the clock has got to, with the changes that stopped it there */
    const settle = (changes: Partial<ReplayState>) => {
      const time = clock.get();
      set(s => {
        const tower = shareTower(s.tower, towerNow(time));
        return { tower, reported: momentOf(tower, time), jumped: false, ...changes };
      });
    };

    const opening = () => {
      const tower = towerNow(0);
      return {
        playing: false,
        speed: 1 as Speed,
        gapMode: session.figures as GapMode,
        highlighted: null,
        pinned: null,
        pinnedByKeyboard: false,
        feedOpen: false,
        feedByKeyboard: false,
        radio: null,
        radioFailed: null,
        comingUp: null,
        ended: false,
        tower,
        jumped: false,
        reported: momentOf(tower, 0),
        scrubbing: false
      };
    };

    return {
      timeline,
      session,
      feed: session.feed(timeline),
      moments: session.moments(timeline),
      stops: session.stops(timeline),
      clock,
      reached,
      playButtonRef: { current: null },
      seekId: 0,
      ...opening(),
      play: () => {
        if (get().ended) jumpTo(0);
        set({ playing: true, scrubbing: false });
      },
      pause: () => settle({ playing: false }),
      toggle: () => (get().playing ? get().pause() : get().play()),
      setSpeed: speed => set({ speed }),
      stepSpeed: direction =>
        set(s => {
          const index = SPEEDS.indexOf(s.speed) + direction;
          return { speed: SPEEDS[Math.min(Math.max(index, 0), SPEEDS.length - 1)] };
        }),
      seek: time => jumpTo(time),
      seekBy: seconds => jumpTo(clock.get() + seconds),
      seekLap: direction => jumpTo(stopTarget(get().stops, { time: clock.get(), direction })),
      seekMoment: direction => {
        const now = performance.now();
        // Pressed again soon after a jump, it goes on from there: at 60× playback is already well
        // past that moment's start, and would jump to it again
        const again =
          lastJump && lastJump.seekId === get().seekId && now - lastJump.at < JUMP_AGAIN;
        const time = direction === -1 && again ? lastJump!.start : clock.get();
        const moment = momentFrom(get().moments, { time, direction });
        if (!moment) return;
        const start = momentStart(moment);
        jumpTo(start, { comingUp: moment });
        lastJump = { start, at: now, seekId: get().seekId };
      },
      grab: () => settle({ scrubbing: true }),
      release: () => set({ scrubbing: false }),
      setGapMode: gapMode => set({ gapMode }),
      highlight: driver => set({ highlighted: driver }),
      togglePin: (driver, { keyboard = false } = {}) =>
        set(s => ({
          pinned: s.pinned === driver ? null : driver,
          pinnedByKeyboard: keyboard,
          feedOpen: false
        })),
      pinNeighbour: direction =>
        set(s => {
          const index = s.tower.rows.findIndex(row => row.driver === s.pinned);
          const next = index === -1 ? undefined : s.tower.rows.at(Math.max(index + direction, 0));
          // The pointer may still rest on the row that was clicked: the map follows the new car
          return next ? { pinned: next.driver, pinnedByKeyboard: false, highlighted: null } : s;
        }),
      unpin: () => set({ pinned: null }),
      toggleFeed: ({ keyboard = false } = {}) =>
        set(s => ({ feedOpen: !s.feedOpen, feedByKeyboard: keyboard, pinned: null })),
      playRadio: id => set({ radio: id, radioFailed: null }),
      stopRadio: () => set({ radio: null }),
      failRadio: () => set(s => ({ radio: null, radioFailed: s.radio })),
      restart: () => {
        jumpTo(0);
        set({ playing: true, scrubbing: false });
      },
      finish: () => {
        clock.set(timeline.duration);
        settle({ ended: true, playing: false });
      },
      reset: () => {
        markSeek();
        clock.set(0);
        reached.set(0);
        set(s => {
          const fresh = opening();
          return { ...fresh, tower: shareTower(s.tower, fresh.tower), jumped: true };
        });
      },
      syncTower: view => {
        const current = get().tower;
        const tower = shareTower(current, view);
        if (tower !== current) set({ tower, jumped: false });
      }
    };
  });

export type ReplayStore = ReturnType<typeof createReplayStore>;
