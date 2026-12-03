'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { buttonVariants } from '~/components/ui';
import { ROUTES } from '~/constants';

/*
 * On a not-found page under /races/[year]: back to that season when the year is one we show,
 * otherwise to the calendar. Not-found pages get no params, so this reads them on the client.
 */
export const SeasonBackLink = ({ years }: { years: number[] }) => {
  const { year } = useParams<{ year: string }>();
  const season = years.find(candidate => String(candidate) === year);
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
