import { ReactNode } from 'react';

interface ReplayLayoutProps {
  header: ReactNode;
  map: ReactNode;
  controls: ReactNode;
  tower: ReactNode;
}

/*
 * The replay screen, shared by the skeleton, the loader and the player so nothing shifts as
 * they swap. Desktop: one screen under the site header, the map and controls on the left and
 * the 340px timing tower on the right. Phones: one column (top bar, map, controls, tower).
 */
export const ReplayLayout = ({ header, map, controls, tower }: ReplayLayoutProps) => (
  <div className="page-container flex flex-col gap-4 py-4 lg:grid lg:h-[calc(100dvh-4rem-1px)] lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[auto_minmax(0,1fr)] lg:gap-5 lg:py-5">
    <div className="lg:col-span-2">{header}</div>
    <div className="flex min-h-0 flex-col gap-3">
      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-xl panel p-3 sm:p-5">
        {map}
      </div>
      <div className="rounded-xl panel">{controls}</div>
    </div>
    <section aria-label="Timing tower" className="min-h-0 overflow-y-auto rounded-xl panel">
      {tower}
    </section>
  </div>
);
