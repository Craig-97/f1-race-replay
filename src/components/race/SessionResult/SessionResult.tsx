import { getQualifying, getRaceResult, getWeekendResults, resultOptions } from '~/lib/data';
import { isPractice, Race, SESSION_LABELS, SessionKind, sprintRace } from '~/lib/season';
import { Practice } from '../Practice';
import { Qualifying } from '../Qualifying';
import { SprintResult } from '../SprintResult';

interface SessionResultProps {
  race: Race;
  slug: string;
  // One that has been run
  kind: SessionKind;
}

/* The result of any session of a weekend but the race itself */
export const SessionResult = async ({ race, slug, kind }: SessionResultProps) => {
  const { year } = race;
  if (kind === 'qualifying') {
    return <Qualifying rows={await getQualifying(resultOptions(race))} year={year} />;
  }
  if (kind === 'sprint-qualifying') {
    const results = await getWeekendResults(race);
    return <Qualifying rows={results[kind] ?? []} year={year} sprint />;
  }
  if (isPractice(kind)) {
    const results = await getWeekendResults(race);
    return (
      <Practice
        rows={results[kind] ?? []}
        year={year}
        title={SESSION_LABELS[kind]}
        isAwaited={race.status !== 'finished'}
      />
    );
  }
  const sprint = kind === 'sprint' ? sprintRace(race) : null;
  if (!sprint) return null;
  return (
    <SprintResult
      sprint={sprint}
      slug={slug}
      classification={await getRaceResult(resultOptions(sprint))}
    />
  );
};
