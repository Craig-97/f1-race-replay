import { useLayoutEffect } from 'react';

/* Where a navigation that should start at the top of its page is heading */
let destination: string | null = null;

/* Says so, on the way: from a link that has `scroll={false}`, so that nothing else scrolls it */
export const landAtTop = (pathname: string) => {
  destination = pathname;
};

/*
 * Scrolls to the top as the page asked for by `landAtTop` arrives, and does nothing for any other
 * arrival, so Back, Forward and direct loads keep the browser's scrolling. Left to itself Next.js
 * keeps the old position, or scrolls the page segment into view, past the layout's header. A
 * layout effect: it runs before a view transition looks at the new page, and again each time
 * Next.js shows a page it had kept hidden.
 */
export const useTopLanding = () => {
  useLayoutEffect(() => {
    if (destination === window.location.pathname) {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
    // Spent by whichever page arrived: a visitor who went elsewhere first isn't moved later
    destination = null;
  }, []);
};
