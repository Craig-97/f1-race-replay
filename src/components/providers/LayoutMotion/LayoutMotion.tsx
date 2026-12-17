'use client';

import { ReactNode } from 'react';
import { LazyMotion } from 'motion/react';
import { useLayoutFeatures } from '~/hooks';

/*
 * Gives the `m` elements below it layout animations (rows sliding to new places, a pill sliding
 * between options) without putting `domMax` in the page's first load: its chunk is fetched after
 * hydration, the first time one of these renders. Until it arrives the elements below show their
 * server HTML without animating (a few milliseconds on a page's first load); then Motion takes
 * them over, running any entrance they skipped. No layout animation runs on a first render anyway.
 */
export const LayoutMotion = ({ children }: { children: ReactNode }) => {
  const features = useLayoutFeatures();
  return (
    <LazyMotion features={features} strict>
      {children}
    </LazyMotion>
  );
};
