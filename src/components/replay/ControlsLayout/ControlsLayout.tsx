import { ReactNode } from 'react';

interface ControlsLayoutProps {
  play: ReactNode;
  speed: ReactNode;
  scrubber: ReactNode;
  /* The race clock, shown here under the scrubber until the top bar has room for it (lg) */
  clock: ReactNode;
}

/*
 * Where the playback controls sit, shared by the controls and their skeleton so nothing moves
 * when the replay arrives: Play and speed on one row and the scrubber under them, or all on one
 * row once the panel is wide enough
 */
export const ControlsLayout = ({ play, speed, scrubber, clock }: ControlsLayoutProps) => (
  <div className="@container p-3">
    <div className="flex flex-col gap-2 @3xl:flex-row @3xl:items-center @3xl:gap-4">
      <div className="flex items-center gap-2 sm:gap-3">
        {play}
        {speed}
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        {scrubber}
        <div className="mt-1 flex h-5 items-center lg:hidden">{clock}</div>
      </div>
    </div>
  </div>
);
