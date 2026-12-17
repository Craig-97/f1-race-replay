import { Metadata } from 'next';
import { SeasonBackLink } from '~/components/calendar';
import { NotFoundMessage } from '~/components/layout';

export const metadata: Metadata = {
  title: 'Page not found'
};

/*
 * Static, with no data: Next renders this into every page under /races/[year], so anything it
 * loaded would cost each of them requests and cap their lifetime
 */
export default function SeasonNotFound() {
  return <NotFoundMessage action={<SeasonBackLink />} />;
}
