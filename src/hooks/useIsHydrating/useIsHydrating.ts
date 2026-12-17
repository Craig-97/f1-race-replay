import { useSyncExternalStore } from 'react';

const subscribeNothing = () => () => undefined;
const onClient = () => false;
// React reads the server's snapshot while rendering on the server and hydrating its HTML, and
// only then
const whileHydrating = () => true;

/* True on the server and while hydrating server HTML; false in every render after */
export const useIsHydrating = () =>
  useSyncExternalStore(subscribeNothing, onClient, whileHydrating);
