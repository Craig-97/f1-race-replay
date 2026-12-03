import { RaceStatus } from '~/lib/season';

// Finished races show their winner instead
const LABELS: Record<Exclude<RaceStatus, 'finished'>, string> = {
  upcoming: 'Upcoming',
  pending: 'Results soon',
  cancelled: 'Cancelled'
};

/* Why a race card isn't a link yet (or ever) */
export const RaceStatusBadge = ({ status }: { status: Exclude<RaceStatus, 'finished'> }) => (
  <span className="inline-flex h-7 items-center rounded-full border border-line-strong px-3 font-display text-xs font-semibold tracking-[0.12em] text-muted uppercase">
    {LABELS[status]}
  </span>
);
