import { createRadioPlayer } from './radioPlayer';

const setup = () => {
  const audio = document.createElement('audio');
  // Called with `new`, so not an arrow function
  vi.stubGlobal('Audio', function Audio() {
    return audio;
  });
  const play = vi.spyOn(audio, 'play').mockResolvedValue();
  const pause = vi.spyOn(audio, 'pause');
  const onEnd = vi.fn();
  const onError = vi.fn();
  return { audio, play, pause, onEnd, onError, player: createRadioPlayer({ onEnd, onError }) };
};

describe('createRadioPlayer', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('unlocks once with silence, and never over a clip', () => {
    const { audio, play, player } = setup();
    player.unlock();
    player.unlock();
    expect(play).toHaveBeenCalledTimes(1);
    expect(audio.src).toMatch(/^data:audio\/wav/);
    const bytes = atob(audio.src.split(',')[1]);
    expect(bytes).toHaveLength(124);
    expect([...bytes.slice(44)].every(byte => byte.charCodeAt(0) === 128)).toBe(true);
  });

  it('says when a clip ends, but not when the silence does', () => {
    const { audio, onEnd, player } = setup();
    player.unlock();
    audio.dispatchEvent(new Event('ended'));
    expect(onEnd).not.toHaveBeenCalled();
    player.play('https://f1.test/a.mp3');
    audio.dispatchEvent(new Event('ended'));
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it('says once when a clip fails', async () => {
    const { audio, play, onError, player } = setup();
    play.mockRejectedValue(new DOMException('', 'NotSupportedError'));
    player.play('https://f1.test/a.mp3');
    audio.dispatchEvent(new Event('error'));
    await vi.waitFor(() => expect(onError).toHaveBeenCalled());
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it('treats a clip the browser won’t start by itself as over, not broken', async () => {
    const { play, onEnd, onError, player } = setup();
    play.mockRejectedValue(new DOMException('', 'NotAllowedError'));
    player.play('https://f1.test/a.mp3');
    await vi.waitFor(() => expect(onEnd).toHaveBeenCalledTimes(1));
    expect(onError).not.toHaveBeenCalled();
  });

  it('says nothing about a clip that was stopped while loading', async () => {
    const { play, pause, onEnd, onError, player } = setup();
    play.mockRejectedValue(new DOMException('', 'AbortError'));
    player.play('https://f1.test/a.mp3');
    player.stop();
    await Promise.resolve();
    await Promise.resolve();
    expect(pause).toHaveBeenCalled();
    expect(onEnd).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
  });
});
