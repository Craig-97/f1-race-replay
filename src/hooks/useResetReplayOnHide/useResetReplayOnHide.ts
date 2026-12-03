import { useLayoutEffect } from 'react';
import { useReplayStoreApi } from '~/state/replay';

/*
 * Next.js keeps recently visited pages alive but hidden (React Activity), so leaving a replay
 * would otherwise keep its state. This resets the player when its page is hidden, before it can
 * be shown again: coming back opens it paused on the grid like a new visit. (The clock's loop
 * stops anyway, since hiding runs effect cleanups.)
 */
export const useResetReplayOnHide = () => {
  const store = useReplayStoreApi();

  useLayoutEffect(() => () => store.getState().reset(), [store]);
};
