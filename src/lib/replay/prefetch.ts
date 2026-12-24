import { noop } from '@tanstack/react-query';
import { getQueryClient } from '../queryClient';
import { replayTimelineQuery } from './query';

/*
 * A race's timeline into the browser's query cache, where the player finds it. Imported on demand
 * by the replay links, so their pages don't load TanStack Query.
 */
export const prefetchReplayTimeline = (sessionKey: number) => {
  const client = getQueryClient();
  const query = replayTimelineQuery(sessionKey);
  if (client.getQueryData(query.queryKey)) return;
  // Errors are the player's to show: it asks for the same query
  client.query(query).catch(noop);
};
