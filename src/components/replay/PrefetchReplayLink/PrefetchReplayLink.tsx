'use client';

import { ComponentProps, useRef, useState } from 'react';
import Link from 'next/link';
import { preload } from 'react-dom';
import { noop, useQueryClient } from '@tanstack/react-query';
import { ROUTES } from '~/constants';
import { replayTimelineQuery } from '~/lib/replay/query';

type PrefetchReplayLinkProps = ComponentProps<typeof Link> & {
  /* The finished race whose timeline to fetch ahead */
  sessionKey: number;
  /*
   * Also hold back the replay page's own prefetch until then, for a page that mustn't download
   * the timeline just by loading: prefetching a prebuilt replay page preloads it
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
  const queryClient = useQueryClient();
  const asked = useRef(false);
  const [intended, setIntended] = useState(false);

  const prefetch = () => {
    setIntended(true);
    const query = replayTimelineQuery(sessionKey);
    if (asked.current || queryClient.getQueryData(query.queryKey)) return;
    asked.current = true;
    // The same preload the replay page asks for, made first: the query's fetch takes its
    // response, and React drops the page's preload as a duplicate, so it's one download
    preload(ROUTES.replayTimeline(sessionKey), { as: 'fetch', crossOrigin: 'anonymous' });
    // Errors are the player's to show: it asks for the same query
    queryClient.query(query).catch(noop);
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
