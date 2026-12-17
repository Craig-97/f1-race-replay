import { useEffect, useState } from 'react';
import { domAnimation, FeatureBundle } from 'motion/react';

/*
 * The Motion features for elements that animate `layout`: `domAnimation` (what the root loads) at
 * first, then `domMax` once its chunk has loaded after hydration. Motion keeps loaded features
 * for the whole app, so a later mount already has them.
 */
export const useLayoutFeatures = () => {
  const [features, setFeatures] = useState<FeatureBundle>(domAnimation);

  useEffect(() => {
    let live = true;
    import('./features').then(({ domMax }) => {
      if (live) setFeatures(domMax);
    });
    return () => {
      live = false;
    };
  }, []);

  return features;
};
