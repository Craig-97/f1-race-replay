import { DecodedTimeline } from './decode';
import { Moment, MOMENT_SPAN } from './moments';
import { SessionKind } from './session';

/* Every this many pixels from the bar, dragging moves half as far, down to an eighth */
const FINE_STEP = 40;
const FINEST = 1 / 8;

/* How far dragging moves the replay with the pointer `distance` pixels above or below the bar */
export const scrubRate = (distance: number) =>
  distance <= FINE_STEP ? 1 : Math.max(0.5 ** (Math.ceil(distance / FINE_STEP) - 1), FINEST);

export interface ScrubDrag {
  /* The pointer, and where on the bar it has dragged to (pixels from the bar's start) */
  pointer: number;
  position: number;
}

/*
 * Where a drag is after the pointer moves to `pointer`. At full speed the position keeps its
 * distance from the pointer; slowed, it covers only a share of the way.
 */
export const dragTo = (
  drag: ScrubDrag,
  { pointer, rate, width }: { pointer: number; rate: number; width: number }
): ScrubDrag => ({
  pointer,
  position: Math.min(Math.max(drag.position + (pointer - drag.pointer) * rate, 0), width)
});

export interface ScrubDetails {
  /* "Lap 23 of 58, 0:41:07" */
  at: string;
  /* "VER leads", "NOR P4"; empty past the furthest moment reached */
  places: string[];
  /* The key moment under the pointer */
  moment: string | null;
}

interface Options {
  session: SessionKind;
  moments: Moment[];
  time: number;
  /* The furthest the replay has been: nothing from later is told */
  reached: number;
  pinned: number | null;
  /* How near (seconds) a key moment has to be */
  near: number;
}

/* What the scrubber says about `time` before the replay goes there */
export const scrubDetailsAt = (
  timeline: DecodedTimeline,
  { session, moments, time, reached, pinned, near }: Options
): ScrubDetails => {
  const view = session.towerAt(timeline, time);
  const at = session.describe(timeline, view);
  if (time > reached) return { at, places: [], moment: null };

  const code = (driver: number) =>
    timeline.drivers.find(({ number }) => number === driver)?.code ?? `Car ${driver}`;
  const [first] = view.rows;
  const own = view.rows.find(({ driver }) => driver === pinned);
  const lead = first && session.lead(view);
  const isOut = own?.status === 'out' || own?.status === 'dsq';
  const places = [
    ...(lead ? [`${code(first.driver)} ${lead}`] : []),
    ...(own && (own !== first || !lead)
      ? [`${code(own.driver)} ${isOut ? 'out' : `P${own.position}`}`]
      : [])
  ];

  // A moment's text can tell of others up to `MOMENT_SPAN` after it
  const seen = moments.filter(moment => {
    const over = Math.min(moment.time + MOMENT_SPAN, timeline.duration);
    return over <= reached && Math.abs(moment.time - time) <= near;
  });
  const nearest = seen.toSorted((a, b) => Math.abs(a.time - time) - Math.abs(b.time - time)).at(0);
  return { at, places, moment: nearest?.text ?? null };
};
