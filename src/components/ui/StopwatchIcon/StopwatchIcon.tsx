import { cn } from '~/lib/cn';

/* A solid stopwatch in the current text colour, its hand cut out. Decorative. */
export const StopwatchIcon = ({ className }: { className?: string }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    fill="currentColor"
    className={cn('size-5', className)}>
    <path d="M9 1h6a1.25 1.25 0 0 1 0 2.5h-1.6v2h-2.8v-2H9A1.25 1.25 0 0 1 9 1ZM18.6 4.6l2 2a1.2 1.2 0 0 1-1.7 1.7l-2-2a1.2 1.2 0 0 1 1.7-1.7Z" />
    <path
      fillRule="evenodd"
      d="M12 4.8a9.1 9.1 0 1 0 0 18.2 9.1 9.1 0 0 0 0-18.2ZM10.7 9.4v4.9a1.3 1.3 0 0 0 .5 1l3 2.3a1.3 1.3 0 0 0 1.6-2l-2.5-2V9.4a1.3 1.3 0 0 0-2.6 0Z"
    />
  </svg>
);
