import { cn } from '~/lib/cn';

/* An arrow coming round to its start, in signal red, for "Replay from start". Decorative. */
export const RestartIcon = ({ className }: { className?: string }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 16 16"
    fill="none"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={cn('size-3.5 stroke-signal', className)}>
    <path d="M2.5 8a5.5 5.5 0 1 0 1.6-3.9" />
    <path d="M2.5 1.5v3.2h3.2" />
  </svg>
);
