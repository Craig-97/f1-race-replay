'use client';

import { useId } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { m } from 'motion/react';
import { DRIVER_PANEL_FADE, DRIVER_PANEL_SPRING, DRIVER_PANEL_SWITCH_FADE } from '~/constants';
import { useDriverPanelArrival, useEscapeKey } from '~/hooks';
import { useReplayStore } from '~/state/replay';
import { DriverLapsView } from '../DriverLapsView';
import { DRIVER_PANEL_ID, towerRowId } from './constants';

/*
 * The pinned driver's panel, between the map and the controls: open while a car is pinned in the
 * tower (one state). Close, Escape or the driver's row again closes it. Closed from the keyboard
 * inside the panel, focus goes back to that row; closed by a click, focus is let go so Space plays.
 * A fixed height (the map gives up the space), so only its body scrolls.
 */
export const DriverPanel = () => {
  const pinned = useReplayStore(s => s.pinned);

  return pinned === null ? null : <OpenPanel driver={pinned} />;
};

const OpenPanel = ({ driver }: { driver: number }) => {
  const { keyboard, unpin, details, row } = useReplayStore(
    useShallow(s => ({
      keyboard: s.pinnedByKeyboard,
      unpin: s.unpin,
      details: s.timeline.drivers.find(d => d.number === driver)!,
      row: s.tower.rows.find(r => r.driver === driver)
    }))
  );
  const { panelRef, closeRef } = useDriverPanelArrival({ driver, keyboard });
  const headingId = useId();

  // From the keyboard, focus in the panel goes back to the row. A click lets go of it instead, so
  // Space plays and pauses rather than pressing the row
  const close = ({ keyboard }: { keyboard: boolean }) => {
    const inPanel = panelRef.current?.contains(document.activeElement) ?? false;
    unpin();
    if (!inPanel) return;
    if (keyboard) document.getElementById(towerRowId(driver))?.focus();
    else if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  };
  useEscapeKey(() => close({ keyboard: true }), { enabled: true });

  return (
    <m.section
      ref={panelRef}
      id={DRIVER_PANEL_ID}
      aria-labelledby={headingId}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={DRIVER_PANEL_FADE}
      // Phones: scrolled to with a little room above it
      className="@container relative h-70 shrink-0 scroll-mt-4 overflow-hidden rounded-xl panel lg:h-[clamp(200px,32dvh,300px)]">
      {/* First, so Tab goes on from it into the panel. Above the content, including the lap table's
          sticky header (z-1), so nothing can paint over it */}
      <button
        ref={closeRef}
        type="button"
        aria-label="Close"
        // A click with no pointer behind it (detail 0) came from Enter or Space
        onClick={event => close({ keyboard: event.detail === 0 })}
        className="absolute top-1 right-1 z-2 inline-flex size-11 cursor-pointer items-center justify-center rounded-lg text-xl leading-none text-muted transition-colors duration-150 ease-snap hover:text-text focus-visible:focus-ring-inset">
        <span aria-hidden="true">×</span>
      </button>
      <m.div
        initial={{ y: 8 }}
        animate={{ y: 0 }}
        transition={DRIVER_PANEL_SPRING}
        className="h-full">
        {/* Another driver: the content fades in again, the panel stays */}
        <m.div
          key={driver}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={DRIVER_PANEL_SWITCH_FADE}
          className="h-full p-3 sm:p-4">
          <DriverLapsView driver={details} row={row} headingId={headingId} />
        </m.div>
      </m.div>
    </m.section>
  );
};
