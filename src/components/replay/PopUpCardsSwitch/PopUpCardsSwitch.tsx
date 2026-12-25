'use client';

import { usePopUpCards } from '~/hooks';
import { FeedSwitch } from '../FeedSwitch';

/* The feed's "Pop-up cards" switch, saved and shared by every replay */
export const PopUpCardsSwitch = () => {
  const { popUpCards, togglePopUpCards } = usePopUpCards();

  return (
    <FeedSwitch
      label="Pop-up cards"
      note="Over the track map, while this feed is closed."
      on={popUpCards}
      onToggle={togglePopUpCards}
    />
  );
};
