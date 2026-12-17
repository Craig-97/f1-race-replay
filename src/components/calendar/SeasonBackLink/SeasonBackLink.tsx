'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { buttonVariants } from '~/components/ui';
import { ROUTES } from '~/constants';
import { seasonInUrl } from '~/lib/season';

/*
 * On a not-found page under /races/[year]: back to the season of a race that isn't there,
 * otherwise to the calendar. It works from the URL alone: loading the seasons we show would put
 * their OpenF1 requests, and their lifetime, into every page under /races/[year], because Next
 * renders the not-found boundary into them. Not-found pages get no params, so this reads them on
 * the client.
 */
export const SeasonBackLink = () => {
  const season = seasonInUrl(useParams<{ year?: string; slug?: string }>());
  const className = buttonVariants({ variant: 'primary', size: 'lg' });

  return season === undefined ? (
    <Link href={ROUTES.home} className={className}>
      Go to the calendar
    </Link>
  ) : (
    <Link href={ROUTES.season(season)} className={className}>
      All {season} races
    </Link>
  );
};
