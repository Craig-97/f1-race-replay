'use client';

import { ReactNode } from 'react';
import { domAnimation, LazyMotion, MotionConfig } from 'motion/react';

/*
 * Every Motion animation follows the visitor's reduced-motion setting.
 *
 * `m` elements get animations, exits, variants and hover/tap/focus from `domAnimation`, the
 * lighter feature set. Layout animations need `domMax`, which `LayoutMotion` loads on the pages
 * that use them. `strict` makes a full `motion` element throw in development, as it would load
 * every feature again.
 */
export const MotionProvider = ({ children }: { children: ReactNode }) => (
  <MotionConfig reducedMotion="user">
    <LazyMotion features={domAnimation} strict>
      {children}
    </LazyMotion>
  </MotionConfig>
);
