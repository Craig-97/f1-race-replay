import { createSwitchSetting } from './switchSetting';

/* Whether what just happened gets a card over the replay's map */
const popUpCards = createSwitchSetting('f1-replay.pop-up-cards.v1');

export const getPopUpCardsSnapshot = popUpCards.getSnapshot;
export const subscribePopUpCards = popUpCards.subscribe;
export const togglePopUpCards = popUpCards.toggle;
