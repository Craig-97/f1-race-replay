import { cn } from '~/lib/cn';

/* A stopwatch, in the current text colour. Decorative. */
export const StopwatchIcon = ({ className }: { className?: string }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={cn('size-4', className)}>
    <path d="M9.5 2.5h5M12 2.5v3M19 6l-1.5 1.5M12 10v4l2.5 1.5" />
    <circle cx="12" cy="14" r="8" />
  </svg>
);
