'use client';

import { useTopLanding } from '~/hooks';

/*
 * In a layout, starts the page at the top when a link asked for that (a calendar card). Not under
 * a Suspense boundary, so it arrives with the first commit of the navigation.
 */
export const TopLanding = () => {
  useTopLanding();
  return null;
};
