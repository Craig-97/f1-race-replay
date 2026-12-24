import { createSwitchSetting } from './switchSetting';

/* Whether team radio plays by itself as the replay reaches it */
const autoPlay = createSwitchSetting('f1-replay.radio-auto-play.v1');

export const getRadioAutoPlaySnapshot = autoPlay.getSnapshot;
export const subscribeRadioAutoPlay = autoPlay.subscribe;
export const toggleRadioAutoPlay = autoPlay.toggle;
