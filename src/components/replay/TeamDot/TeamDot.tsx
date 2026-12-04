import { cn } from '~/lib/cn';
import { ReplayDriver } from '~/lib/replay';

/* A tower row's team colour: solid, or a ring for the team's second car, as on the track map */
export const TeamDot = ({ driver }: { driver: ReplayDriver }) => {
  const ring = driver.marker === 'ring';

  return (
    <span
      aria-hidden="true"
      className={cn('size-2.5 rounded-full', ring && 'border-2 bg-bg')}
      style={ring ? { borderColor: driver.colour } : { backgroundColor: driver.colour }}
    />
  );
};
