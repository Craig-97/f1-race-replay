import { getSoundSnapshot, setSoundMuted, subscribeSound, toggleSoundMuted } from './sound';

describe('sound preference', () => {
  beforeEach(() => {
    localStorage.clear();
    setSoundMuted(false);
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('is on until saved otherwise, and anything unknown counts as on', () => {
    expect(getSoundSnapshot()).toBe('on');
    localStorage.setItem('f1-replay.sound.v1', 'banana');
    expect(getSoundSnapshot()).toBe('on');
  });

  it('saves under f1-replay.sound.v1 and tells subscribers', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeSound(listener);

    setSoundMuted(true);
    expect(localStorage.getItem('f1-replay.sound.v1')).toBe('off');
    expect(getSoundSnapshot()).toBe('off');
    expect(listener).toHaveBeenCalledTimes(1);

    toggleSoundMuted();
    expect(getSoundSnapshot()).toBe('on');

    unsubscribe();
    setSoundMuted(true);
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('follows other tabs through the storage event', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeSound(listener);

    window.dispatchEvent(new StorageEvent('storage', { key: 'f1-replay.sound.v1' }));
    window.dispatchEvent(new StorageEvent('storage', { key: 'something-else' }));

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith('storage');
    unsubscribe();
  });

  it('tells subscribers a change in this document is local', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeSound(listener);

    setSoundMuted(true);

    expect(listener).toHaveBeenCalledWith('local');
    unsubscribe();
  });

  it('keeps working for the page when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });

    setSoundMuted(true);
    expect(getSoundSnapshot()).toBe('off');
    toggleSoundMuted();
    expect(getSoundSnapshot()).toBe('on');
  });

  it('still toggles when only writing is blocked', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });

    setSoundMuted(true);
    expect(getSoundSnapshot()).toBe('off');
  });
});
