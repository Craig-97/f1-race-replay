import { preload } from 'react-dom';
import { ROUTES } from '~/constants';

/*
 * Starts the browser downloading a race's timeline ahead of the query's fetch, which has the same
 * URL and mode and so is handed this response. Asking again for the same race does nothing.
 */
export const preloadReplayTimeline = (sessionKey: number) =>
  preload(ROUTES.replayTimeline(sessionKey), { as: 'fetch', crossOrigin: 'anonymous' });
