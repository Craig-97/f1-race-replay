import { RaceStatus } from '~/lib/season';

// Finished races show their winner instead
const LABELS: Record<Exclude<RaceStatus, 'finished'>, string> = {
  upcoming: 'Upcoming',
  pending: 'Results soon',
  cancelled: 'Cancelled'
};

export interface StatusLabelOptions {
  status: Exclude<RaceStatus, 'finished'>;
  // The weekend already has a session to show
  underWay?: boolean;
}

/* What a race without a winner is waiting for. Once the race itself has been run, its result */
export const statusLabel = ({ status, underWay = false }: StatusLabelOptions) =>
  underWay && status === 'upcoming' ? 'Weekend under way' : LABELS[status];
