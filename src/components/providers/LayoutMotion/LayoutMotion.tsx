'use client';

import { ReactNode } from 'react';
import { LazyMotion } from 'motion/react';
import { useLayoutFeatures } from '~/hooks';

/*
 * Gives the `m` elements below it layout animations (rows sliding to new places, a pill sliding
 * between options) without putting `domMax` in the page's first load. Until its chunk arrives
 * they keep `domAnimation`, so fades and entrances run as usual; the swap re-renders them, and
 * from then on they animate their layout. No layout animation runs on a first render anyway.
 */
export const LayoutMotion = ({ children }: { children: ReactNode }) => {
  const features = useLayoutFeatures();
  return (
    <LazyMotion features={features} strict>
      {children}
    </LazyMotion>
  );
};
