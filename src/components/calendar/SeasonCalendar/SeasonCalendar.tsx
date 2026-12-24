import { ReactNode } from 'react';
import Link from 'next/link';
import { buttonVariants, Entrance, EntranceItem } from '~/components/ui';
import { ROUTES } from '~/constants';
import { cn } from '~/lib/cn';
import { getSeason, getSeasonYears } from '~/lib/data';
import { isUnderWay } from '~/lib/season';
import { getCircuitOutline } from '~/lib/track';
import { RaceCard } from '../RaceCard';
import { SeasonTabs } from '../SeasonTabs';
import { GRID, HEADINGS, INTRO } from './constants';

interface SeasonCalendarProps {
  year: number;
  // Between the season switcher and the cards: the latest race hero on `/`
  hero?: ReactNode;
  // 2 on `/` under the live hero, whose headline is the page's
  headingLevel?: 1 | 2;
}

/* A season's heading, the season switcher and a card per race in calendar order */
export const SeasonCalendar = async ({ year, hero, headingLevel = 1 }: SeasonCalendarProps) => {
  const { Tag: Heading, size, cardLevel } = HEADINGS[headingLevel];
  const [races, years] = await Promise.all([getSeason(year), getSeasonYears()]);

  return (
    <div className="page-container flex flex-col gap-8 pt-10 pb-16 sm:gap-10 sm:pt-14 sm:pb-24">
      <div className="flex flex-col gap-6">
        <Entrance className="flex flex-col gap-3">
          <EntranceItem>
            <Heading className={cn('font-display leading-none font-bold uppercase italic', size)}>
              {year} Season
            </Heading>
          </EntranceItem>
          <EntranceItem>
            <p className="text-lg text-pretty text-muted">{INTRO}</p>
          </EntranceItem>
          {races.some(race => race.status === 'finished') ? (
            <EntranceItem className="pt-2">
              <Link href={ROUTES.standings(year)} className={buttonVariants()}>
                Standings
              </Link>
            </EntranceItem>
          ) : null}
        </Entrance>
        {/* Outside the entrance: the tabs stay put between seasons while the underline slides */}
        <SeasonTabs years={years} active={year} />
      </div>
      {hero}
      <ol className={GRID}>
        {races.map(({ sessions, ...race }, index) => (
          <RaceCard
            key={race.sessionKey}
            race={race}
            underWay={isUnderWay({ ...race, sessions })}
            outline={getCircuitOutline(race)}
            index={index}
            titleLevel={cardLevel}
          />
        ))}
      </ol>
    </div>
  );
};
