'use client';

import { useId } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { motion } from 'motion/react';
import { DRIVER_PANEL_FADE, DRIVER_PANEL_SPRING, DRIVER_PANEL_SWITCH_FADE } from '~/constants';
import { useDriverPanelArrival, useEscapeKey } from '~/hooks';
import { useReplayStore } from '~/state/replay';
import { DriverLapsView } from '../DriverLapsView';
import { DRIVER_PANEL_ID, towerRowId } from './constants';

/*
 * The pinned driver's panel, between the map and the controls: open while a car is pinned in the
 * tower (one state). Close, Escape or the driver's row again closes it; closing from inside the
 * panel hands focus back to that row. A fixed height (the map gives up the space), so only its
 * body scrolls.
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

  const close = () => {
    const inPanel = panelRef.current?.contains(document.activeElement) ?? false;
    unpin();
    if (inPanel) document.getElementById(towerRowId(driver))?.focus();
  };
  useEscapeKey(close, { enabled: true });

  return (
    <motion.section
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
        onClick={close}
        className="absolute top-1 right-1 z-2 inline-flex size-11 cursor-pointer items-center justify-center rounded-lg text-xl leading-none text-muted transition-colors duration-150 ease-snap hover:text-text focus-visible:focus-ring-inset">
        <span aria-hidden="true">×</span>
      </button>
      <motion.div
        initial={{ y: 8 }}
        animate={{ y: 0 }}
        transition={DRIVER_PANEL_SPRING}
        className="h-full">
        {/* Another driver: the content fades in again, the panel stays */}
        <motion.div
          key={driver}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={DRIVER_PANEL_SWITCH_FADE}
          className="h-full p-3 sm:p-4">
          <DriverLapsView driver={details} row={row} headingId={headingId} />
        </motion.div>
      </motion.div>
    </motion.section>
  );
};
