import { RaceStatus } from '~/lib/season';

// Finished races show their winner instead
const LABELS: Record<Exclude<RaceStatus, 'finished'>, string> = {
  upcoming: 'Upcoming',
  pending: 'Results soon',
  cancelled: 'Cancelled'
};

interface RaceStatusBadgeProps {
  status: Exclude<RaceStatus, 'finished'>;
  // The race is still to come, but the weekend has a session to show
  underWay?: boolean;
}

/* A race card's state before it has a winner to show */
export const RaceStatusBadge = ({ status, underWay = false }: RaceStatusBadgeProps) => (
  <span className="inline-flex h-7 items-center rounded-full border border-line-strong px-3 font-display text-xs font-semibold tracking-[0.12em] text-muted uppercase">
    {underWay ? 'Weekend under way' : LABELS[status]}
  </span>
);
