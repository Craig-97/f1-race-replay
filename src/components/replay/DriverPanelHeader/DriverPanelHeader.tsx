import { TeamBar, TyreBadge } from '~/components/ui';
import { cn } from '~/lib/cn';
import { ReplayDriver, TowerRow } from '~/lib/replay';
import { STATUS_TAGS } from '../TowerRow/gapLabel';

interface DriverPanelHeaderProps {
  driver: ReplayDriver;
  /* The driver's tower row at the moment; undefined if they aren't in the tower */
  row: TowerRow | undefined;
  headingId: string;
  /* The tyre's age now, "12 laps" or "New"; left out when unknown */
  tyreAge?: string;
}

/* The tower's PIT / OUT / DSQ tag, else the position */
const Place = ({ row }: { row: TowerRow }) => {
  if (row.status === 'running') {
    return (
      <span className="font-display text-base font-bold italic">
        <span aria-hidden="true">P{row.position}</span>
        <span className="sr-only">Position {row.position}</span>
      </span>
    );
  }
  return (
    <span
      className={cn(
        'rounded-sm px-1.5 py-0.5 font-display text-xs font-bold tracking-[0.08em]',
        row.status === 'pit' ? 'bg-text text-bg' : 'border border-line-strong text-muted'
      )}>
      {STATUS_TAGS[row.status]}
    </span>
  );
};

/*
 * The driver panel's heading: team colour, full name (wraps, never cut short), code and team,
 * then where they are in the tower and the tyre they're on
 */
export const DriverPanelHeader = ({ driver, row, headingId, tyreAge }: DriverPanelHeaderProps) => (
  // Clear of the panel's Close button
  <div className="flex gap-3 pr-10">
    <TeamBar colour={driver.colour} className="mt-1 h-9 w-1.5" />
    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
      <div>
        <h2
          id={headingId}
          className="font-display text-lg leading-tight font-bold tracking-wide uppercase italic">
          {driver.name}
        </h2>
        <p className="text-sm text-muted">
          {driver.code} · {driver.team}
        </p>
      </div>
      {row ? (
        <div className="flex items-center gap-3 text-sm">
          <Place row={row} />
          <span className="inline-flex items-center gap-1.5 text-muted">
            <TyreBadge compound={row.compound} />
            {tyreAge}
          </span>
        </div>
      ) : null}
    </div>
  </div>
);
