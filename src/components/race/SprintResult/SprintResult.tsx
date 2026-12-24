import { PrefetchReplayLink } from '~/components/links';
import { buttonVariants, PlayIcon } from '~/components/ui';
import { ROUTES } from '~/constants';
import { ClassificationRow, formatLocalDate, Race } from '~/lib/season';
import { Classification } from '../Classification';
import { ResultsNote } from '../ResultsNote';

interface SprintResultProps {
  // The sprint as a race of its own (`sprintRace`)
  sprint: Race;
  slug: string;
  // Null until it has finished
  classification: ClassificationRow[] | null;
}

/* A sprint weekend's other race: the way into its replay, then its classification */
export const SprintResult = ({ sprint, slug, classification }: SprintResultProps) => (
  <div className="flex flex-col gap-6">
    <div className="flex flex-wrap items-center justify-between gap-4">
      <p className="text-pretty text-muted">
        The sprint on {formatLocalDate(sprint.localDate, { year: true })}, a short race for points.
      </p>
      {classification ? (
        <PrefetchReplayLink
          sessionKey={sprint.sessionKey}
          href={ROUTES.sprintReplay(sprint.year, slug)}
          className={buttonVariants({ variant: 'primary' })}>
          <PlayIcon />
          Watch sprint replay
        </PrefetchReplayLink>
      ) : null}
    </div>
    {classification ? (
      <Classification classification={classification} year={sprint.year} title="Sprint" />
    ) : (
      <ResultsNote>The sprint&rsquo;s result isn&rsquo;t available yet.</ResultsNote>
    )}
  </div>
);
