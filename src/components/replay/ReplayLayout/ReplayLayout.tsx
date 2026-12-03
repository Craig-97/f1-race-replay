import { ReactNode } from 'react';
import { ShortcutsDisclosure } from '../ShortcutsDisclosure';

interface ReplayLayoutProps {
  header: ReactNode;
  /* Lap counter, race clock and track status, at the top bar's end */
  status: ReactNode;
  map: ReactNode;
  controls: ReactNode;
  tower: ReactNode;
}

/*
 * The replay screen, shared by the skeleton, the loader and the player so nothing shifts as
 * they swap. Desktop: one screen under the site header. The left column is the top bar, the map
 * with the controls under it, and the shortcuts. The 340px timing tower runs beside the top bar
 * and the map and controls, ending level with the controls' bottom edge. Its rows shrink from
 * 36px to 28px to fit, and it only scrolls below that. Phones: one column (top bar in two rows,
 * map, controls, shortcuts, tower), with the controls sticking to the top while the tower
 * scrolls under them.
 */
export const ReplayLayout = ({ header, status, map, controls, tower }: ReplayLayoutProps) => (
  <div className="page-container flex flex-col gap-4 py-4 lg:grid lg:h-[calc(100dvh-4rem-1px)] lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[auto_minmax(0,1fr)_auto] lg:gap-x-5 lg:gap-y-3 lg:py-5">
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3 lg:col-start-1 lg:row-start-1 lg:mb-2">
      <div className="min-w-0 sm:flex-1">{header}</div>
      {status}
    </div>
    {/* On phones its children join the page column, so the controls can stick across the tower */}
    <div className="flex min-h-0 flex-col gap-3 max-lg:contents lg:col-start-1 lg:row-start-2">
      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-xl panel p-3 sm:p-5">
        {map}
      </div>
      <div className="z-10 rounded-xl max-lg:sticky max-lg:top-0 max-lg:bg-bg max-lg:shadow-[0_12px_24px_-12px_rgb(0_0_0/0.9)]">
        <div className="rounded-xl panel">{controls}</div>
      </div>
    </div>
    <div className="lg:col-start-1 lg:row-start-3">
      <ShortcutsDisclosure />
    </div>
    <section
      aria-label="Timing tower"
      className="flex min-h-0 flex-col overflow-y-auto rounded-xl panel lg:col-start-2 lg:row-span-2 lg:row-start-1">
      {tower}
    </section>
  </div>
);
