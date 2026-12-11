import { ReactNode } from 'react';

interface ControlsLayoutProps {
  play: ReactNode;
  speed: ReactNode;
  scrubber: ReactNode;
  /* The race clock: under the scrubber, or at the row's end once the panel is wide enough */
  clock: ReactNode;
}

/*
 * Where the playback controls sit, shared by the controls and their skeleton so nothing moves
 * when the replay arrives: Play and speed on one row with the scrubber and the clock under
 * them, or all on one row once the panel is wide enough. The clock's box fits the race time
 * only ("0:00:00", also "2:59:59", in mono figures; before lights out the clock shows "−0:08"),
 * so the scrubber keeps its length as the text changes and gets the rest of the row.
 */
export const ControlsLayout = ({ play, speed, scrubber, clock }: ControlsLayoutProps) => (
  <div className="@container p-3">
    <div className="flex flex-col gap-2 @3xl:flex-row @3xl:items-center @3xl:gap-4">
      <div className="flex items-center gap-2 sm:gap-3">
        {play}
        {speed}
      </div>
      <div className="min-w-0 @3xl:flex-1">{scrubber}</div>
      <div className="-mt-1 flex h-5 items-center @3xl:mt-0 @3xl:w-18 @3xl:shrink-0 @3xl:justify-end">
        {clock}
      </div>
    </div>
  </div>
);
