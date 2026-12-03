import { cn } from '~/lib/cn';

/* The play triangle in signal red, inside the replay links. Decorative. */
export const PlayIcon = ({ className }: { className?: string }) => (
  <svg aria-hidden="true" viewBox="0 0 12 14" className={cn('size-3 fill-signal', className)}>
    <path d="M0 0v14l12-7z" />
  </svg>
);
