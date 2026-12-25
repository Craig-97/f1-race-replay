import { cn } from '~/lib/cn';

/* A solid warning triangle in the current text colour, its mark cut out. Decorative. */
export const WarningIcon = ({ className }: { className?: string }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    fill="currentColor"
    className={cn('size-5', className)}>
    <path
      fillRule="evenodd"
      d="M9.6 3.4a2.8 2.8 0 0 1 4.8 0l8 13.9a2.8 2.8 0 0 1-2.4 4.2H4a2.8 2.8 0 0 1-2.4-4.2ZM10.5 8.5v5a1.5 1.5 0 0 0 3 0v-5a1.5 1.5 0 0 0-3 0ZM12 16.2a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2Z"
    />
  </svg>
);
