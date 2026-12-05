import { useLayoutEffect } from 'react';
import { MotionValue } from 'motion/react';

/* The mounted outlines waiting to hear that a morph is bringing theirs in, by transition name */
const watchers = new Map<string, Set<() => void>>();

/*
 * Tells the outline arriving under `name` that a morph has formed. React only calls `onShare` on
 * the side that is leaving, so that side calls this for the other.
 */
export const announceMorph = (name: string) => watchers.get(name)?.forEach(arrive => arrive());

interface Options {
  // The outline's view transition name; without one it never morphs
  name?: string;
  // How much of the outline is drawn (0 → 1)
  progress: MotionValue<number>;
}

/*
 * An outline a morph brings in arrives already drawn, rather than drawing itself again under the
 * transition. A layout effect, so it is listening by the time the transition starts.
 */
export const useMorphArrival = ({ name, progress }: Options) => {
  useLayoutEffect(() => {
    if (!name) return;
    // `jump` also stops a draw already under way
    const arrive = () => progress.jump(1);
    const named = watchers.get(name) ?? new Set();
    watchers.set(name, named.add(arrive));
    return () => {
      named.delete(arrive);
      if (!named.size) watchers.delete(name);
    };
  }, [name, progress]);
};
