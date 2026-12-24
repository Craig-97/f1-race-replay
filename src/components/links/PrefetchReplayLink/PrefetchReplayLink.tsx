'use client';

import { ComponentProps, useRef, useState } from 'react';
import Link from 'next/link';
import { preloadReplayTimeline } from '~/lib/replay/preload';

type PrefetchReplayLinkProps = ComponentProps<typeof Link> & {
  /* The finished race whose timeline to fetch ahead */
  sessionKey: number;
  /*
   * Also hold back the replay page's own prefetch until then, for a page that should ask for
   * nothing of the replay just by loading
   */
  deferRoute?: boolean;
};

/*
 * A link into a replay that starts downloading the race's timeline as soon as the visitor
 * shows intent (pointer over it, a touch on it, or keyboard focus), so the player usually finds
 * it already in TanStack Query's cache. Once per link; a cached timeline is never fetched again.
 */
export const PrefetchReplayLink = ({
  sessionKey,
  deferRoute = false,
  ...props
}: PrefetchReplayLinkProps) => {
  const asked = useRef(false);
  const [intended, setIntended] = useState(false);

  const prefetch = () => {
    setIntended(true);
    if (asked.current) return;
    asked.current = true;
    // The same preload the player asks for, made at once while the query's code loads: the query's
    // fetch takes its response, and React drops any later preload of it, so it's one download
    preloadReplayTimeline(sessionKey);
    import('~/lib/replay/prefetch').then(
      ({ prefetchReplayTimeline }) => prefetchReplayTimeline(sessionKey),
      // The player fetches it itself
      () => undefined
    );
  };

  return (
    <Link
      {...props}
      prefetch={deferRoute && !intended ? false : props.prefetch}
      onPointerEnter={prefetch}
      onPointerDown={prefetch}
      onFocus={prefetch}
    />
  );
};
