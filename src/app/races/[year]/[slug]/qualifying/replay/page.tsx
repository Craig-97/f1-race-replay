import { Metadata } from 'next';
import { QualifyingReplay } from '~/components/qualifyingReplay';
import { getLatestRace, replayableQualifying } from '~/lib/data';

type Props = PageProps<'/races/[year]/[slug]/qualifying/replay'>;

export const instant = true;

/* As the race replay: only the latest race's qualifying is built ahead, the rest on first visit */
export const generateStaticParams = async () => {
  const latest = await getLatestRace();
  return latest?.slug ? [{ year: String(latest.year), slug: latest.slug }] : [];
};

export const generateMetadata = async ({ params }: Props): Promise<Metadata> => {
  const session = await replayableQualifying(params, 'qualifying');
  if (!session) return {};
  return {
    title: `Replay: ${session.name} ${session.year}`,
    description: `Rewatch the ${session.year} ${session.name} as live timing: every car on the track map through Q1, Q2 and Q3.`
  };
};

export default function QualifyingReplayPage({ params }: Props) {
  return <QualifyingReplay params={params} kind="qualifying" />;
}
