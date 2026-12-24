import { ReactNode } from 'react';

interface ControlsLayoutProps {
  play: ReactNode;
  speed: ReactNode;
  scrubber: ReactNode;
  /* The previous / next moment buttons (nothing in a race without key moments) */
  moments: ReactNode;
  /* The race clock: under the scrubber, or at the row's end once the panel is wide enough */
  clock: ReactNode;
}

/*
 * Where the playback controls sit, shared by the controls and their skeleton so nothing moves
 * when the replay arrives: Play and speed on one row with the scrubber under them, then the
 * clock and the key moments, or all on one row once the panel is wide enough. The clock's box fits the race time
 * only ("0:00:00", also "2:59:59", in mono figures; before lights out the clock shows "−0:08"),
 * so the scrubber keeps its length as the text changes and gets the rest of the row.
 */
export const ControlsLayout = ({ play, speed, scrubber, moments, clock }: ControlsLayoutProps) => (
  <div className="@container p-3">
    <div className="flex flex-col gap-2 @3xl:flex-row @3xl:items-center @3xl:gap-4">
      <div className="flex items-center gap-2 sm:gap-3">
        {play}
        {speed}
      </div>
      <div className="min-w-0 @3xl:flex-1">{scrubber}</div>
      {/* Narrow: one row under the scrubber, the clock then the moments. Wide: both on the row */}
      <div className="-mt-1 flex h-9 items-center justify-between @3xl:contents">
        <div className="@3xl:order-1 @3xl:flex @3xl:w-18 @3xl:shrink-0 @3xl:justify-end">
          {clock}
        </div>
        {moments}
      </div>
    </div>
  </div>
);
