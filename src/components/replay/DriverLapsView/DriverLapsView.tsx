'use client';

import { useShallow } from 'zustand/react/shallow';
import { withLapTags } from '~/lib/qualifying/lapTags';
import { currentTyreAge, driverLapsAt, ReplayDriver, TowerRow } from '~/lib/replay';
import { formatTyreAge } from '~/lib/season';
import { useReplayStore } from '~/state/replay';
import { DriverPanelHeader } from '../DriverPanelHeader';
import { LapTable } from '../LapTable';
import { StintList } from '../StintList';
import { StintStrip } from '../StintStrip';

interface DriverLapsViewProps {
  driver: ReplayDriver;
  row: TowerRow | undefined;
  headingId: string;
}

/*
 * The driver panel's Laps view: the header, the stints and the lap table, all as they stand at the
 * replay's moment and nothing from later. It re-renders only when a sector or lap completes
 * somewhere in the field, or the driver's tower row changes (4 times a second at most).
 *
 * In a wide panel (`@xl`): header, strip and stint list on the left (220px), the lap table
 * scrolling on the right. In a narrow one (phones): header and strip on top, then one scrolling
 * area with the stint list above the table, so the table keeps its room in a 280px panel.
 */
export const DriverLapsView = ({ driver, row, headingId }: DriverLapsViewProps) => {
  const { timeline, shown, started, time, jumped } = useReplayStore(
    useShallow(s => ({
      timeline: s.timeline,
      shown: s.tower.sectorsShown,
      started: s.tower.clock >= 0,
      // Only moves with the figures the panel shows of qualifying
      time: s.timeline.qualifying ? s.tower.clock + s.timeline.lightsOut : 0,
      jumped: s.jumped
    }))
  );
  const all = driverLapsAt(timeline, {
    driver: driver.number,
    shown,
    status: row?.status ?? 'running',
    started
  });
  const laps = timeline.qualifying
    ? withLapTags(all, { timeline, driver: driver.number, time })
    : all;
  const age = currentTyreAge(laps);
  // 0 on the grid, so the strip shows no lap raced yet
  const lapNow = laps.live?.lap ?? laps.laps[0]?.lap ?? 0;

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 @xl:flex-row @xl:gap-5">
      <div className="flex shrink-0 flex-col gap-3 @xl:min-h-0 @xl:w-55">
        <DriverPanelHeader
          driver={driver}
          row={row}
          headingId={headingId}
          tyreAge={age === null ? undefined : formatTyreAge(age)}
        />
        <StintStrip
          stints={laps.stints}
          lapNow={lapNow}
          totalLaps={timeline.totalLaps}
          animate={!jumped}
        />
        <StintList
          stints={laps.stints}
          variant="full"
          className="flex-col overflow-y-auto @max-xl:hidden"
        />
      </div>
      <div
        // Focusable so the keyboard can scroll it
        tabIndex={0}
        role="region"
        aria-label="Laps"
        // Wide: starts under the panel's Close button, which sits over this column's top
        className="min-h-0 flex-1 overflow-y-auto rounded-sm focus-visible:focus-ring @xl:mt-8">
        <StintList stints={laps.stints} variant="compact" className="mb-3 @xl:hidden" />
        <LapTable laps={laps} animate={!jumped} />
      </div>
    </div>
  );
};
