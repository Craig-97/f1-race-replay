'use client';

import { useId } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { m } from 'motion/react';
import { DRIVER_PANEL_SWITCH_FADE } from '~/constants';
import { useReplayStore } from '~/state/replay';
import { DriverLapsView } from '../DriverLapsView';
import { ReplayPanel } from '../ReplayPanel';
import { DRIVER_PANEL_ID, towerRowId } from './constants';

/*
 * The pinned driver's panel, between the map and the controls: open while a car is pinned in the
 * tower (one state). Close, Escape or the driver's row again closes it (see `ReplayPanel`).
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
  const headingId = useId();

  return (
    <ReplayPanel
      id={DRIVER_PANEL_ID}
      headingId={headingId}
      shown={driver}
      keyboard={keyboard}
      onClose={unpin}
      openerId={towerRowId(driver)}>
      {/* Says who it is now when ↑ / ↓ move to another car: focus doesn't move */}
      <span role="status" className="sr-only">
        {details.name}
      </span>
      {/* Another driver: the content fades in again, the panel stays */}
      <m.div
        key={driver}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={DRIVER_PANEL_SWITCH_FADE}
        className="h-full p-3 sm:p-4">
        <DriverLapsView driver={details} row={row} headingId={headingId} />
      </m.div>
    </ReplayPanel>
  );
};
