import { cn } from '~/lib/cn';
import { StandingChange, standingChange } from '~/lib/season';

const DIRECTIONS = {
  up: { word: 'Up', chevron: 'M2.5 7.5 6 4l3.5 3.5', className: 'text-gain' },
  down: { word: 'Down', chevron: 'M2.5 4.5 6 8l3.5-3.5', className: 'text-loss' }
} as const;

/* Places gained or lost over the weekend: a chevron and the number, "–" for none, or "New" */
export const StandingsChange = ({ standing }: { standing: StandingChange }) => {
  const { kind, places } = standingChange(standing);
  if (kind === 'new') return <span className="text-faint">New</span>;
  if (kind === 'same') {
    return (
      <>
        <span aria-hidden="true" className="text-faint">
          –
        </span>
        <span className="sr-only">No change</span>
      </>
    );
  }

  const { word, chevron, className } = DIRECTIONS[kind];
  return (
    <span className={cn('inline-flex items-center gap-1 num whitespace-nowrap', className)}>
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
      <span aria-hidden="true">{places}</span>
      <span className="sr-only">{`${word} ${places} ${places === 1 ? 'place' : 'places'}`}</span>
    </span>
  );
};
