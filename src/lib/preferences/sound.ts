import { createSwitchSetting } from './switchSetting';

/* Whether the replay makes any sound, shared by every replay and every tab */
const sound = createSwitchSetting('f1-replay.sound.v1');

export const getSoundSnapshot = sound.getSnapshot;
export const subscribeSound = sound.subscribe;
export const setSoundMuted = (muted: boolean) => sound.set(muted ? 'off' : 'on');
export const toggleSoundMuted = sound.toggle;
