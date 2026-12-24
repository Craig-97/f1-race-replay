import { cn } from '~/lib/cn';
import { DIRECTIONS } from './constants';

interface PlacesChangeProps {
  // Places gained, or lost when negative
  places: number;
  className?: string;
}

/* Places gained or lost: a chevron and the number, or "–" for none */
export const PlacesChange = ({ places, className }: PlacesChangeProps) => {
  if (places === 0) {
    return (
      <span className={className}>
        <span aria-hidden="true" className="text-faint">
          –
        </span>
        <span className="sr-only">No change</span>
      </span>
    );
  }

  const { word, chevron, className: colour } = DIRECTIONS[places > 0 ? 'up' : 'down'];
  const count = Math.abs(places);
  return (
    <span className={cn('inline-flex items-center gap-1 num whitespace-nowrap', colour, className)}>
      <svg
        aria-hidden="true"
        viewBox="0 0 12 12"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="size-3 shrink-0">
        <path d={chevron} />
      </svg>
      <span aria-hidden="true">{count}</span>
      <span className="sr-only">{`${word} ${count} ${count === 1 ? 'place' : 'places'}`}</span>
    </span>
  );
};
