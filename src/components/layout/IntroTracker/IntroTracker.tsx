'use client';

import { useIntroTracker } from '~/hooks';

/* Draws nothing: it notes when the visitor is somewhere other than `/` (see `useIntroTracker`) */
export const IntroTracker = () => {
  useIntroTracker();
  return null;
};
