import { cn } from '~/lib/cn';
import { DIRECTIONS } from './constants';

interface PlacesChangeProps {
  // Places gained, or lost when negative
  places: number;
  className?: string;
}

/*
 * Places gained or lost: a chevron and the number, or "–" for none. One element, as a results
 * table has dozens
 */
export const PlacesChange = ({ places, className }: PlacesChangeProps) => {
  if (places === 0) {
    return (
      <span role="img" aria-label="No change" className={cn('text-faint', className)}>
        –
      </span>
    );
  }

  const { word, className: direction } = DIRECTIONS[places > 0 ? 'up' : 'down'];
  const count = Math.abs(places);
  return (
    <span
      role="img"
      aria-label={`${word} ${count} ${count === 1 ? 'place' : 'places'}`}
      className={cn('chevron num whitespace-nowrap', direction, className)}>
      {count}
    </span>
  );
};
