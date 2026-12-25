import { useSyncExternalStore } from 'react';
import { getPopUpCardsSnapshot, subscribePopUpCards, togglePopUpCards } from '~/lib/preferences';

const getServerSnapshot = () => 'on' as const;

/* The saved "Pop-up cards" setting (on until the visitor turns it off), for every replay */
export const usePopUpCards = () => {
  const setting = useSyncExternalStore(
    subscribePopUpCards,
    getPopUpCardsSnapshot,
    getServerSnapshot
  );
  return { popUpCards: setting === 'on', togglePopUpCards };
};
