import { useState } from 'react';
import { FeatureBundle, LazyFeatureBundle } from 'motion/react';

// Set once the chunk has loaded: Motion keeps loaded features for the whole app
let loaded: FeatureBundle | undefined;

const loadLayoutFeatures = () =>
  import('./features').then(({ domMax }) => {
    loaded = domMax;
    return domMax;
  });

/*
 * The `LazyMotion` features for elements that animate `layout`: `domMax`, from its own chunk.
 * Until it first loads this is the loader, so `LazyMotion` fetches it after hydration and only
 * then gives the elements below it their renderer: they mount their layout tracking with it.
 * (Swapping `domAnimation` for `domMax` under elements already mounted would add the tracking
 * without ever attaching it to their DOM node, so they would never animate their layout.)
 * Once loaded, later mounts get the features at once. Fixed for each mount, as `LazyMotion`
 * reads them once.
 */
export const useLayoutFeatures = () => {
  const [features] = useState<FeatureBundle | LazyFeatureBundle>(
    () => loaded ?? loadLayoutFeatures
  );
  return features;
};
