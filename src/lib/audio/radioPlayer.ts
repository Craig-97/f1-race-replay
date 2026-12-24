interface RadioPlayerOptions {
  /* The clip played to its end, or the browser wouldn't let it start by itself */
  onEnd: () => void;
  /* The clip couldn't be loaded or played */
  onError: () => void;
}

/* 10 ms of silence (8-bit mono WAV at 8 kHz, whose middle value is "gICA" in base64) */
const SILENCE = `data:audio/wav;base64,UklGRnQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YVAAAACA${'gICA'.repeat(26)}gA==`;

/*
 * Plays team radio clips straight from F1's server, one at a time. Safari lets a page start audio
 * by itself only on an element that has already played from a press, so there is one element for
 * every clip, and `unlock` plays silence on it: call it inside the press that starts the replay.
 */
export const createRadioPlayer = ({ onEnd, onError }: RadioPlayerOptions) => {
  const audio = new Audio();
  let current: string | null = null;
  let unlocked = false;

  /* The clip is over, unless another has taken its place */
  const over = (url: string | null, tell: () => void) => {
    if (url === null || current !== url) return;
    current = null;
    tell();
  };

  const onEnded = () => over(current, onEnd);
  const onFailed = () => over(current, onError);
  audio.addEventListener('ended', onEnded);
  audio.addEventListener('error', onFailed);

  const stop = () => {
    current = null;
    audio.pause();
  };

  return {
    unlock: () => {
      if (unlocked || current) return;
      unlocked = true;
      audio.src = SILENCE;
      // Refused: the clips then need a press of their own
      audio.play().catch(() => undefined);
    },
    play: (url: string) => {
      current = url;
      unlocked = true;
      audio.src = url;
      audio.play().catch((error: unknown) => {
        const refused = error instanceof DOMException && error.name === 'NotAllowedError';
        over(url, refused ? onEnd : onError);
      });
    },
    stop,
    close: () => {
      stop();
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onFailed);
      // Lets go of the clip, so it stops downloading
      audio.removeAttribute('src');
      audio.load();
    }
  };
};
