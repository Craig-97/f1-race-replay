import { useLayoutEffect } from 'react';
import { usePathname } from 'next/navigation';
import { ROUTES } from '~/constants';
import { useIntroStore } from '~/state/intro';

/*
 * The intro belongs to a document that loads `/`. Being on any other page, whether it was loaded
 * first or reached from `/` mid-intro, means `/` shows no intro from then on. Mount once, in the
 * root layout.
 */
export const useIntroTracker = () => {
  const pathname = usePathname();

  useLayoutEffect(() => {
    if (pathname !== ROUTES.home) useIntroStore.getState().drop();
  }, [pathname]);
};
