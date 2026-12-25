'use client';

import { useShallow } from 'zustand/react/shallow';
import { AnimatePresence, m } from 'motion/react';
import { SCRUB_PREVIEW_FADE } from '~/constants';
import { ScrubPoint } from '~/hooks';
import { scrubDetailsAt } from '~/lib/replay';
import { useReplayStore } from '~/state/replay';

/* How near the pointer (pixels) a key moment's mark has to be */
const NEAR = 6;

/*
 * What is at the pointer's moment, above the scrubber's bar: the lap and race clock and, where the
 * replay has already been, who leads, the pinned driver's place and the key moment there. Hidden
 * from screen readers: the slider's value says where it is.
 */
export const ScrubPreview = ({ point }: { point: ScrubPoint | null }) => (
  <AnimatePresence>
    {point ? (
      <m.div
        key="preview"
        aria-hidden="true"
        data-scrub-preview
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={SCRUB_PREVIEW_FADE}
        className="pointer-events-none absolute inset-x-0 bottom-full z-10">
        <Details point={point} />
      </m.div>
    ) : null}
  </AnimatePresence>
);

const Details = ({ point: { time, position, width, fine } }: { point: ScrubPoint }) => {
  const { timeline, session, moments, reached, pinned } = useReplayStore(
    useShallow(s => ({
      timeline: s.timeline,
      session: s.session,
      moments: s.moments,
      reached: s.reached.get(),
      pinned: s.pinned
    }))
  );
  const { at, places, moment } = scrubDetailsAt(timeline, {
    session,
    moments,
    time,
    reached,
    pinned,
    near: (NEAR / width) * timeline.duration
  });

  return (
    <div
      // Over the pointer, but never past either end of the bar
      style={{ transform: `translateX(clamp(0px, ${position}px - 50%, ${width}px - 100%))` }}
      className="w-max max-w-full rounded-lg border border-line-strong bg-bg/90 px-3 py-2 text-sm backdrop-blur-md">
      <p className="flex flex-wrap items-baseline gap-x-2 font-semibold tabular-nums">
        {at}
        {fine ? <span className="eyebrow text-faint">Fine</span> : null}
      </p>
      {places.length > 0 ? <p className="text-muted">{places.join(' · ')}</p> : null}
      {moment ? <p className="max-w-64 text-pretty text-muted">{moment}</p> : null}
    </div>
  );
};
