/* The saved sound setting, shared by every replay and every tab */
export type SoundSetting = 'on' | 'off';

/* Where a change came from: this document's own button or key, or another tab */
export type SoundChangeSource = 'local' | 'storage';

type Listener = (source?: SoundChangeSource) => void;

const STORAGE_KEY = 'f1-replay.sound.v1';

const listeners = new Set<Listener>();

/*
 * Stands in for storage once it has failed (blocked, or a write over quota): the setting then
 * lasts for the page's lifetime, and is read from here, not from the stale stored value
 */
let remembered: SoundSetting = 'on';
let storageFailed = false;

const toSetting = (value: string | null): SoundSetting => (value === 'off' ? 'off' : 'on');

export const getSoundSnapshot = (): SoundSetting => {
  if (storageFailed) return remembered;
  try {
    return toSetting(localStorage.getItem(STORAGE_KEY));
  } catch {
    return remembered;
  }
};

export const subscribeSound = (listener: Listener) => {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === STORAGE_KEY) listener('storage');
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
};

export const setSoundMuted = (muted: boolean) => {
  const setting: SoundSetting = muted ? 'off' : 'on';
  remembered = setting;
  try {
    localStorage.setItem(STORAGE_KEY, setting);
    storageFailed = false;
  } catch {
    // Blocked or full storage: the setting isn't remembered beyond this page
    storageFailed = true;
  }
  listeners.forEach(listener => listener('local'));
};

export const toggleSoundMuted = () => setSoundMuted(getSoundSnapshot() === 'on');
