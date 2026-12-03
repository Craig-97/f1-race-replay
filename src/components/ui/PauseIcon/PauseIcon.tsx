import { cn } from '~/lib/cn';

/* Two bars in signal red, the pause partner of `PlayIcon`. Decorative. */
export const PauseIcon = ({ className }: { className?: string }) => (
  <svg aria-hidden="true" viewBox="0 0 12 14" className={cn('size-3 fill-signal', className)}>
    <path d="M1 0h3.5v14H1zM7.5 0H11v14H7.5z" />
  </svg>
);
