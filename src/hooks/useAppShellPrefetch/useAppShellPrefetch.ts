import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

interface Options {
  // Pages built ahead whose routes' App Shells are wanted
  hrefs: string[];
  // Asks again when this changes, as a `<Link>` in view would after a navigation
  after: string;
}

/*
 * Fetches routes' App Shells (their skeletons) from pages that are already built, for links that
 * don't prefetch their own page. A route's shell is shared by every URL it serves, so those links
 * still show their skeleton the moment they're clicked.
 *
 * Returns a function that asks again, for a sign a click is coming: a shell expires after a few
 * idle minutes. Asking for one still cached costs nothing.
 */
export const useAppShellPrefetch = ({ hrefs, after }: Options) => {
  const router = useRouter();

  useEffect(() => {
    for (const href of hrefs) router.prefetch(href);
  }, [router, hrefs, after]);

  return () => {
    for (const href of hrefs) router.prefetch(href);
  };
};
