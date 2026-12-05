'use client';

import { ReactNode } from 'react';
import { useStore } from 'zustand';
import { introStore } from '~/state/intro';

interface IntroScopeProps {
  children: ReactNode;
  className?: string;
}

/*
 * Marks what is inside it with the lights-out intro's phase, as `data-intro`, which the intro's CSS
 * (`motion.css`) reads. The server's HTML says `play`; without an intro there is no attribute.
 */
export const IntroScope = ({ children, className }: IntroScopeProps) => {
  const phase = useStore(introStore, state => state.phase);

  return (
    <div data-intro={phase === 'none' ? undefined : phase} className={className}>
      {children}
    </div>
  );
};
