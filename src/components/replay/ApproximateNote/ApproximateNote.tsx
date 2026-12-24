import { cn } from '~/lib/cn';

interface ApproximateNoteProps {
  className?: string;
  /* What was tracked: a race, or a qualifying session */
  session?: string;
}

/* On a race with limited tracking data, with the track map */
export const ApproximateNote = ({ className, session = 'race' }: ApproximateNoteProps) => (
  <p className={cn('rounded-md bg-bg/80 px-3 py-2 text-sm text-pretty text-muted', className)}>
    Approximate positions: this {session}&rsquo;s tracking data is limited.
  </p>
);
