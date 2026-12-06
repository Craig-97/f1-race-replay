import { cn } from '~/lib/cn';

/* On a race with limited tracking data, with the track map */
export const ApproximateNote = ({ className }: { className?: string }) => (
  <p className={cn('rounded-md bg-bg/80 px-3 py-2 text-sm text-pretty text-muted', className)}>
    Approximate positions: this race&rsquo;s tracking data is limited.
  </p>
);
