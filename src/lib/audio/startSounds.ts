/*
 * The start sounds, made with the Web Audio API (nothing sampled, no audio files): a beep per
 * light, an engine rev that builds towards lights out, and a launch sound at lights out.
 * Browser-only, and nothing runs at import: the `AudioContext` is made by `unlock`, which must be
 * called from a click or key press.
 */

const MASTER_GAIN = 0.35;
const MUTE_RAMP = 0.08;

const BEEP_HZ = 740;
const BEEP_ATTACK = 0.005;
const BEEP_DECAY = 0.14;

const REV_BASE_HZ = 55;
const REV_RANGE_HZ = 135;
const REV_GAIN = 0.5;
const REV_FOLLOW = 0.08;
/* Silencing is quicker, so a pause or a speed change is heard within about 0.1 s */
const REV_SILENCE = 0.03;
const TREMOLO_HZ = 18;
const TREMOLO_DEPTH = 0.15;

const LAUNCH_START_HZ = 190;
const LAUNCH_PEAK_HZ = 260;
const LAUNCH_END_HZ = 120;
const LAUNCH_RISE = 0.25;
const LAUNCH_FALL = 1.6;
const LAUNCH_GAIN = 0.6;
const NOISE_SECONDS = 0.6;
const NOISE_BAND_HZ = 800;
const NOISE_GAIN = 0.5;

/* How long a paused context keeps running, so the rev's fade-out isn't cut off */
const SUSPEND_DELAY_MS = 150;

/* A gentle saturation curve for the rev's soft clip */
const softClipCurve = () => {
  const length = 256;
  const curve = new Float32Array(new ArrayBuffer(length * Float32Array.BYTES_PER_ELEMENT));
  for (let index = 0; index < length; index += 1) {
    curve[index] = Math.tanh(((index / (length - 1)) * 2 - 1) * 2);
  }
  return curve;
};

interface RevVoice {
  carrier: OscillatorNode;
  sub: OscillatorNode;
  lowpass: BiquadFilterNode;
  gain: GainNode;
}

const createRev = (context: AudioContext, destination: AudioNode): RevVoice => {
  const carrier = context.createOscillator();
  carrier.type = 'sawtooth';
  const sub = context.createOscillator();
  sub.type = 'square';

  const shaper = context.createWaveShaper();
  shaper.curve = softClipCurve();
  const lowpass = context.createBiquadFilter();
  lowpass.type = 'lowpass';

  /* An 18 Hz tremolo: the LFO moves the tremolo gain around 1 − depth */
  const tremolo = context.createGain();
  tremolo.gain.value = 1 - TREMOLO_DEPTH;
  const lfo = context.createOscillator();
  lfo.frequency.value = TREMOLO_HZ;
  const lfoDepth = context.createGain();
  lfoDepth.gain.value = TREMOLO_DEPTH;

  const gain = context.createGain();
  gain.gain.value = 0;

  carrier.connect(shaper);
  sub.connect(shaper);
  shaper.connect(lowpass);
  lowpass.connect(tremolo);
  tremolo.connect(gain);
  gain.connect(destination);
  lfo.connect(lfoDepth);
  lfoDepth.connect(tremolo.gain);

  for (const oscillator of [carrier, sub, lfo]) oscillator.start();
  return { carrier, sub, lowpass, gain };
};

export const createStartAudio = () => {
  let context: AudioContext | undefined;
  let master: GainNode | undefined;
  let rev: RevVoice | undefined;
  let muted = false;
  let suspendTimer: ReturnType<typeof setTimeout> | undefined;
  /* Context time the launch voice finishes at: a pause waits for it, so it isn't cut off */
  let launchEnds = 0;

  const cancelSuspend = () => {
    clearTimeout(suspendTimer);
    suspendTimer = undefined;
  };

  const rampMaster = () => {
    if (!context || !master) return;
    const now = context.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(muted ? 0 : MASTER_GAIN, now + MUTE_RAMP);
  };

  /* First call (from a click or key press) makes the context; later ones wake it up */
  const unlock = () => {
    cancelSuspend();
    if (context) {
      if (context.state === 'suspended') void context.resume();
      return;
    }
    if (typeof AudioContext === 'undefined') return;
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = muted ? 0 : MASTER_GAIN;
    master.connect(context.destination);
    rev = createRev(context, master);
    if (context.state === 'suspended') void context.resume();
  };

  const suspend = () => {
    cancelSuspend();
    const launchLeft = context ? (launchEnds - context.currentTime) * 1000 : 0;
    suspendTimer = setTimeout(
      () => {
        suspendTimer = undefined;
        if (context?.state === 'running') void context.suspend();
      },
      Math.max(SUSPEND_DELAY_MS, launchLeft)
    );
  };

  const setMuted = (value: boolean) => {
    muted = value;
    rampMaster();
  };

  /* Follows the rev level (0–1) every clock change; `audible` false fades it out */
  const setRev = (level: number, audible: boolean) => {
    if (!context || !rev) return;
    const now = context.currentTime;
    const hz = REV_BASE_HZ + REV_RANGE_HZ * level;
    rev.carrier.frequency.setTargetAtTime(hz, now, REV_FOLLOW);
    rev.sub.frequency.setTargetAtTime(hz / 2, now, REV_FOLLOW);
    rev.lowpass.frequency.setTargetAtTime(2.5 * hz, now, REV_FOLLOW);
    if (audible) rev.gain.gain.setTargetAtTime(REV_GAIN * level, now, REV_FOLLOW);
    else rev.gain.gain.setTargetAtTime(0, now, REV_SILENCE);
  };

  const beep = () => {
    if (!context || !master) return;
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    oscillator.type = 'triangle';
    oscillator.frequency.value = BEEP_HZ;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(1, now + BEEP_ATTACK);
    gain.gain.exponentialRampToValueAtTime(0.001, now + BEEP_ATTACK + BEEP_DECAY);
    oscillator.connect(gain);
    gain.connect(master);
    oscillator.start(now);
    oscillator.stop(now + BEEP_ATTACK + BEEP_DECAY + 0.01);
  };

  const launch = () => {
    if (!context || !master) return;
    const now = context.currentTime;

    const voice = context.createOscillator();
    voice.type = 'sawtooth';
    voice.frequency.setValueAtTime(LAUNCH_START_HZ, now);
    voice.frequency.linearRampToValueAtTime(LAUNCH_PEAK_HZ, now + LAUNCH_RISE);
    voice.frequency.exponentialRampToValueAtTime(LAUNCH_END_HZ, now + LAUNCH_RISE + LAUNCH_FALL);
    const voiceGain = context.createGain();
    voiceGain.gain.setValueAtTime(LAUNCH_GAIN, now);
    voiceGain.gain.linearRampToValueAtTime(0, now + LAUNCH_RISE + LAUNCH_FALL);
    voice.connect(voiceGain);
    voiceGain.connect(master);
    voice.start(now);
    voice.stop(now + LAUNCH_RISE + LAUNCH_FALL + 0.05);
    launchEnds = now + LAUNCH_RISE + LAUNCH_FALL + 0.05;

    const noiseBuffer = context.createBuffer(
      1,
      Math.round(context.sampleRate * NOISE_SECONDS),
      context.sampleRate
    );
    const samples = noiseBuffer.getChannelData(0);
    for (let index = 0; index < samples.length; index += 1) samples[index] = Math.random() * 2 - 1;
    const noise = context.createBufferSource();
    noise.buffer = noiseBuffer;
    const band = context.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = NOISE_BAND_HZ;
    const noiseGain = context.createGain();
    noiseGain.gain.setValueAtTime(NOISE_GAIN, now);
    noiseGain.gain.linearRampToValueAtTime(0, now + NOISE_SECONDS);
    noise.connect(band);
    band.connect(noiseGain);
    noiseGain.connect(master);
    noise.start(now);

    /* The engine hands over to the launch */
    rev?.gain.gain.setTargetAtTime(0, now, REV_SILENCE);
  };

  const close = () => {
    cancelSuspend();
    const closing = context;
    launchEnds = 0;
    context = undefined;
    master = undefined;
    rev = undefined;
    if (closing && closing.state !== 'closed') void closing.close();
  };

  return { unlock, suspend, setMuted, setRev, beep, launch, close };
};

export type StartAudio = ReturnType<typeof createStartAudio>;
