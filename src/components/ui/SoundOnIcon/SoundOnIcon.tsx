import { cn } from '~/lib/cn';

/* A speaker with two waves, in the current text colour. Decorative. */
export const SoundOnIcon = ({ className }: { className?: string }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={cn('size-5', className)}>
    <path d="M11 5 6 9H3v6h3l5 4z" />
    <path d="M15.5 9a4 4 0 0 1 0 6" />
    <path d="M18.5 6a8 8 0 0 1 0 12" />
  </svg>
);
