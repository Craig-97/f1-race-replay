/* An on/off setting, on until the visitor turns it off */
export type SwitchValue = 'on' | 'off';

/* Where a change came from: this document's own button or key, or another tab */
export type ChangeSource = 'local' | 'storage';

type Listener = (source?: ChangeSource) => void;

const toValue = (value: string | null): SwitchValue => (value === 'off' ? 'off' : 'on');

/* An on/off setting saved in this browser and shared by every tab */
export const createSwitchSetting = (storageKey: string) => {
  const listeners = new Set<Listener>();

  /*
   * Stands in for storage once it has failed (blocked, or a write over quota): the setting then
   * lasts for the page's lifetime, and is read from here, not from the stale stored value
   */
  let remembered: SwitchValue = 'on';
  let storageFailed = false;

  const getSnapshot = (): SwitchValue => {
    if (storageFailed) return remembered;
    try {
      return toValue(localStorage.getItem(storageKey));
    } catch {
      return remembered;
    }
  };

  const subscribe = (listener: Listener) => {
    listeners.add(listener);
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === storageKey) listener('storage');
    };
    window.addEventListener('storage', onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener('storage', onStorage);
    };
  };

  const set = (value: SwitchValue) => {
    remembered = value;
    try {
      localStorage.setItem(storageKey, value);
      storageFailed = false;
    } catch {
      // Blocked or full storage: the setting isn't remembered beyond this page
      storageFailed = true;
    }
    listeners.forEach(listener => listener('local'));
  };

  return { getSnapshot, subscribe, set, toggle: () => set(getSnapshot() === 'on' ? 'off' : 'on') };
};
