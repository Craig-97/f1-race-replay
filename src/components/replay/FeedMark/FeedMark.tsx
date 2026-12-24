import { cn } from '~/lib/cn';
import { FeedTone } from '~/lib/replay';

const COLOURS: Record<FeedTone, string> = {
  yellow: 'bg-flag-yellow',
  red: 'bg-flag-red',
  green: 'bg-flag-green',
  penalty: 'bg-signal',
  neutral: 'bg-line-strong'
};

/* The bar at an event's left edge, in the colour of what it means. Decorative: the text says it */
export const FeedMark = ({ tone, className }: { tone: FeedTone; className?: string }) => (
  <span
    aria-hidden="true"
    className={cn('w-1 shrink-0 self-stretch rounded-full', COLOURS[tone], className)}
  />
);
