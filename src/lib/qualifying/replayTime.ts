/* A stretch of the session that the replay plays (epoch ms), whole seconds long */
export interface Stretch {
  from: number;
  to: number;
}

/*
 * The replay's time with the breaks left out: each stretch follows straight on from the one
 * before. Everything is still in epoch ms, from the first stretch's start.
 */
export const replayTime = (stretches: Stretch[]) => {
  let used = stretches[0].from;
  const placed = stretches.map(({ from, to }) => {
    const at = used;
    used += to - from;
    return { from, to, at };
  });

  return {
    end: used,
    /* Whether the replay plays this moment */
    has: (time: number) => placed.some(({ from, to }) => time >= from && time <= to),
    /* A moment in a break is the end of the stretch before it; one before the start, the start */
    at: (time: number) => {
      const stretch = placed.findLast(({ from }) => time >= from) ?? placed[0];
      return stretch.at + Math.min(Math.max(time - stretch.from, 0), stretch.to - stretch.from);
    }
  };
};

export type ReplayTime = ReturnType<typeof replayTime>;
