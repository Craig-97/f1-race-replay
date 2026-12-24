import { ReactNode } from 'react';
import { KeyboardShortcuts } from '../KeyboardShortcuts';
import { ShortcutsDisclosure } from '../ShortcutsDisclosure';

interface ReplayLayoutProps {
  header: ReactNode;
  /* The race status as a bar above the map, for phones and up to `lg` */
  statusBar: ReactNode;
  /* The race status as the timing tower's header, from `lg` */
  towerHeader: ReactNode;
  map: ReactNode;
  /* The driver panel or the race feed, between the map and the controls (nothing while closed) */
  panel?: ReactNode;
  controls: ReactNode;
  tower: ReactNode;
  /* The replay of a qualifying session, whose shortcuts differ in name */
  qualifying?: boolean;
}

/*
 * The replay screen, shared by the skeleton, the loader and the player so nothing shifts as they
 * swap. Desktop: one screen under the site header, two grid rows. The left column is the one-line
 * page header (with the keyboard shortcuts at its end), then the map, the driver panel while it's
 * open (the map gives it the room) and the controls. The 340px timing tower spans both rows, ending
 * level with the controls' bottom edge; its rows shrink from 36px to 28px to fit, and it only
 * scrolls below that. Phones: one column (back link, race status bar, map, driver panel, controls,
 * shortcuts, tower), with the controls sticking to the top while the tower scrolls under them.
 */
export const ReplayLayout = ({
  header,
  statusBar,
  towerHeader,
  map,
  panel,
  controls,
  tower,
  qualifying
}: ReplayLayoutProps) => (
  <div className="page-container flex flex-col gap-4 py-4 lg:grid lg:h-[calc(100dvh-4rem-1px)] lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[auto_minmax(0,1fr)] lg:gap-x-5 lg:gap-y-3 lg:py-5">
    <div className="flex items-center justify-between gap-3 lg:col-start-1 lg:row-start-1">
      <div className="min-w-0 flex-1">{header}</div>
      <div className="max-lg:hidden">
        <KeyboardShortcuts qualifying={qualifying} />
      </div>
    </div>
    <div className="lg:hidden">{statusBar}</div>
    {/* On phones its children join the page column, so the controls can stick across the tower */}
    <div className="flex min-h-0 flex-col gap-3 max-lg:contents lg:col-start-1 lg:row-start-2">
      {/* On phones the feed button and event cards have the bottom strip, clear of the track */}
      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-xl panel p-3 max-sm:pb-15 sm:p-5">
        {map}
      </div>
      {panel}
      <div className="z-10 rounded-xl max-lg:sticky max-lg:top-0 max-lg:bg-bg max-lg:shadow-[0_12px_24px_-12px_rgb(0_0_0/0.9)]">
        <div className="rounded-xl panel">{controls}</div>
      </div>
    </div>
    <div className="lg:hidden">
      <ShortcutsDisclosure qualifying={qualifying} />
    </div>
    <section
      aria-label="Timing tower"
      className="flex min-h-0 flex-col gap-2 overflow-y-auto rounded-xl panel p-3 lg:col-start-2 lg:row-span-2 lg:row-start-1">
      <div className="max-lg:hidden">{towerHeader}</div>
      {tower}
    </section>
  </div>
);
