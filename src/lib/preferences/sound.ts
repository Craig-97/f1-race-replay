/* The saved sound setting, shared by every replay and every tab */
export type SoundSetting = 'on' | 'off';

const STORAGE_KEY = 'f1-replay.sound.v1';

const listeners = new Set<() => void>();

/* Stands in for storage when it is blocked: the setting lasts for the page's lifetime */
let remembered: SoundSetting = 'on';

const toSetting = (value: string | null): SoundSetting => (value === 'off' ? 'off' : 'on');

export const getSoundSnapshot = (): SoundSetting => {
  try {
    return toSetting(localStorage.getItem(STORAGE_KEY));
  } catch {
    return remembered;
  }
};

export const subscribe = (listener: () => void) => {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === STORAGE_KEY) listener();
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
  } catch {
    // Blocked storage: the setting isn't remembered beyond this page
  }
  listeners.forEach(listener => listener());
};

export const toggleSoundMuted = () => setSoundMuted(getSoundSnapshot() === 'on');
