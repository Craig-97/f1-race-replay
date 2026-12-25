/*
 * The crowd at the start: a recording that swells, peaks and dies away. By Roman Kurochkin, at a
 * rugby match in Tbilisi (public domain, archive.org `aporee_56023_64048`), as cut for
 * osadavc/vegas-gp-2026-replay. An MP3, which every browser can decode.
 */
const FILE = new URL('./crowd.mp3', import.meta.url);

/* Where in the recording the crowd is loudest, and how long it is (seconds) */
export const CROWD_PEAK = 5.7;
export const CROWD_LENGTH = 13.5;

const GAIN = 1;
/* Joined part-way, it comes in over this long; it goes quicker, as the rev does (seconds) */
const FADE_IN = 0.25;
const FADE_OUT = 0.03;
const STOP_AFTER = 0.2;

interface Output {
  context: AudioContext;
  destination: AudioNode;
}

export const createCrowd = () => {
  let buffer: AudioBuffer | undefined;
  let loading = false;
  let closed = false;
  let playing: { source: AudioBufferSourceNode; gain: GainNode } | undefined;

  /* Without it the start sounds as it does with sound made here alone, so a failure is no error */
  const load = async (context: AudioContext) => {
    if (loading || buffer) return;
    loading = true;
    try {
      const response = await fetch(FILE);
      if (!response.ok) return;
      const decoded = await context.decodeAudioData(await response.arrayBuffer());
      if (!closed) buffer = decoded;
    } catch {
      // Offline, or no decoder: asked for again at the next Play
    } finally {
      loading = false;
    }
  };

  const fadeOut = (context: AudioContext) => {
    if (!playing) return;
    const { source, gain } = playing;
    playing = undefined;
    const now = context.currentTime;
    gain.gain.cancelScheduledValues(now);
    // From where a fade-in still running had got to, or it would click
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.setTargetAtTime(0, now, FADE_OUT);
    source.stop(now + STOP_AFTER);
  };

  const set = (offset: number | null, { context, destination }: Output) => {
    if (offset === null) {
      fadeOut(context);
      return;
    }
    if (playing || !buffer) return;
    const now = context.currentTime;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(GAIN, now + FADE_IN);
    source.connect(gain);
    gain.connect(destination);
    source.start(now, offset);
    playing = { source, gain };
  };

  const close = () => {
    closed = true;
    playing = undefined;
  };

  return { load, ready: () => buffer !== undefined, set, close };
};
