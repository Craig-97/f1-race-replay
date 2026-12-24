import { PlacesChange } from '~/components/ui';
import { StandingChange, standingChange } from '~/lib/season';

/* Places gained or lost over the weekend, or "New" */
export const StandingsChange = ({ standing }: { standing: StandingChange }) => {
  const { kind, places } = standingChange(standing);
  if (kind === 'new') return <span className="text-faint">New</span>;
  return <PlacesChange places={kind === 'down' ? -places : places} />;
};
