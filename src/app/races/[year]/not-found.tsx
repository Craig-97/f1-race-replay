import { Metadata } from 'next';
import { SeasonBackLink } from '~/components/calendar';
import { NotFoundMessage } from '~/components/layout';
import { getSeasonYears } from '~/lib/data';

export const metadata: Metadata = {
  title: 'Page not found'
};

export default async function SeasonNotFound() {
  const years = await getSeasonYears();
  return <NotFoundMessage action={<SeasonBackLink years={years} />} />;
}
