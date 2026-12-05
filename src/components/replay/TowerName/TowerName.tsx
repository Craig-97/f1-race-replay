'use client';

import { useFitsWidth } from '~/hooks';
import { cn } from '~/lib/cn';
import { ReplayDriver } from '~/lib/replay';
import { NAME_CLASS, NAME_MEASURE_CLASS, NAME_TEXT_CLASS } from './constants';

/*
 * A tower row's name column: the surname, or the code when it would not fit (never cut off with
 * an ellipsis). Screen readers hear the full name.
 */
export const TowerName = ({ driver }: { driver: ReplayDriver }) => {
  const { containerRef, contentRef, fits } = useFitsWidth(driver.surname);

  return (
    <span ref={containerRef} className={NAME_CLASS}>
      <span aria-hidden="true" className={NAME_TEXT_CLASS}>
        {fits ? driver.surname : driver.code}
      </span>
      <span
        ref={contentRef}
        aria-hidden="true"
        data-text={driver.surname}
        className={cn(NAME_TEXT_CLASS, NAME_MEASURE_CLASS)}
      />
      <span className="sr-only">{driver.name}</span>
    </span>
  );
};
