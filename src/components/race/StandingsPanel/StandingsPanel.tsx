'use client';

import { ReactNode, useId } from 'react';
import { m, useReducedMotion } from 'motion/react';
import { LayoutMotion } from '~/components/providers';
import { INSTANT, STANDINGS_PANEL_FADE } from '~/constants';
import { cn } from '~/lib/cn';
import { SECTION_HEADING } from '../constants';
import { STANDINGS_PANEL, STANDINGS_PANEL_HEADING } from '../StandingsTables/constants';

interface StandingsPanelProps {
  title: string;
  // Picked in the switch below lg, where one panel shows at a time
  isSelected: boolean;
  // Just picked: fades in
  isEntering: boolean;
  children: ReactNode;
}

/*
 * One championship under its heading. Below lg the panel that isn't picked is hidden by CSS, and
 * the one just picked fades in; from lg both show, and the switch is what's hidden.
 */
export const StandingsPanel = ({
  title,
  isSelected,
  isEntering,
  children
}: StandingsPanelProps) => {
  // Next.js keeps visited tabs alive but hidden, so ids can't be fixed
  const id = useId();
  const reduceMotion = useReducedMotion();

  return (
    <m.section
      aria-labelledby={id}
      // No fade on the first render, only when the switch picks the panel
      initial={false}
      animate={{ opacity: isEntering ? [0, 1] : 1 }}
      transition={reduceMotion ? INSTANT : STANDINGS_PANEL_FADE}
      className={cn(STANDINGS_PANEL, !isSelected && 'max-lg:hidden')}>
      <h3 id={id} className={cn(SECTION_HEADING, STANDINGS_PANEL_HEADING)}>
        {title}
      </h3>
      {/* The rows slide to their new places as the standings replay */}
      <LayoutMotion>{children}</LayoutMotion>
    </m.section>
  );
};
