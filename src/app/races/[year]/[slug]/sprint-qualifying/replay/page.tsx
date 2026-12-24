import { Metadata } from 'next';
import { QualifyingReplay } from '~/components/qualifyingReplay';
import { getLatestSprint, replayableQualifying } from '~/lib/data';

type Props = PageProps<'/races/[year]/[slug]/sprint-qualifying/replay'>;

export const instant = true;

/* As the race replay: only the latest sprint weekend's sprint qualifying is built ahead, the rest on first visit */
export const generateStaticParams = async () => {
  const latest = await getLatestSprint();
  return latest?.slug ? [{ year: String(latest.year), slug: latest.slug }] : [];
};

export const generateMetadata = async ({ params }: Props): Promise<Metadata> => {
  const session = await replayableQualifying(params, 'sprint-qualifying');
  if (!session) return {};
  return {
    title: `Replay: ${session.name} ${session.year}`,
    description: `Rewatch the ${session.year} ${session.name} as live timing: every car on the track map through SQ1, SQ2 and SQ3.`
  };
};

export default function SprintQualifyingReplayPage({ params }: Props) {
  return <QualifyingReplay params={params} kind="sprint-qualifying" />;
}
