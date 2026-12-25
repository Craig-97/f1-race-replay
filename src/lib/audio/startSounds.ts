import { createCrowd } from './crowd';

/*
 * The start sounds, made with the Web Audio API: a soft beep per light, a thick engine rev that
 * builds towards lights out, and an engine roar off the line. Nothing in them is sampled; the
 * crowd behind them (`crowd.ts`) is a recording.
 * Browser-only, and nothing runs at import: the `AudioContext` is made by `unlock`, which must be
 * called from a click or key press.
 */

const MASTER_GAIN = 0.35;
const MUTE_RAMP = 0.08;

/* A short, rounded tone: a sine with a quiet octave below, through a lowpass */
const BEEP_HZ = 360;
const BEEP_GAIN = 0.28;
const BEEP_SUB_GAIN = 0.4;
const BEEP_LOWPASS_HZ = 900;
const BEEP_ATTACK = 0.01;
const BEEP_LENGTH = 0.18;

/* The rev before the start: two detuned saws, a square an octave down, and a little rumble */
const REV_BASE_HZ = 55;
const REV_RANGE_HZ = 135;
const REV_GAIN = 0.5;
const REV_FOLLOW = 0.08;
/* Silencing is quicker, so a pause or a speed change is heard within about 0.1 s */
const REV_SILENCE = 0.03;
const REV_DETUNE_CENTS = { saw: 0, sawTwo: 17, sub: -8 };
const REV_RUMBLE_HZ = 400;
const REV_RUMBLE_GAIN = 0.3;
const TREMOLO_HZ = 18;
const TREMOLO_DEPTH = 0.15;

/*
 * The launch: a field of detuned engines off the line. The pitch climbs fast, steps down at one
 * upshift and climbs again while the lowpass opens, then eases away. [seconds, value] pairs.
 */
const LAUNCH_LENGTH = 1.3;
const LAUNCH_PITCH_HZ: [number, number][] = [
  [0, 75],
  [0.35, 215],
  [0.45, 165],
  [0.95, 245],
  [LAUNCH_LENGTH, 190]
];
const LAUNCH_CUTOFF_HZ: [number, number][] = [
  [0, 350],
  [0.4, 1400],
  [0.48, 900],
  [0.95, 2000],
  [LAUNCH_LENGTH, 600]
];
/* Each voice: waveform, pitch against the fundamental, and how far off it is tuned (cents) */
const LAUNCH_VOICES: { type: OscillatorType; ratio: number; cents: number }[] = [
  { type: 'sawtooth', ratio: 1, cents: -14 },
  { type: 'sawtooth', ratio: 1, cents: 11 },
  { type: 'sawtooth', ratio: 1, cents: 26 },
  { type: 'square', ratio: 0.5, cents: -6 },
  { type: 'square', ratio: 0.5, cents: 9 }
];
const LAUNCH_GAIN = 0.8;
const LAUNCH_ATTACK = 0.08;
const LAUNCH_RUMBLE_HZ = 400;
const LAUNCH_RUMBLE_GAIN = 0.5;
/* A short, quiet wheelspin hiss underneath, never the main sound */
const SPIN_HZ = 2500;
const SPIN_GAIN = 0.06;
const SPIN_ATTACK = 0.1;
const SPIN_LENGTH = 0.3;

const NOISE_SECONDS = LAUNCH_LENGTH + 0.1;

/* How long a paused context keeps running, so the rev's fade-out isn't cut off */
const SUSPEND_DELAY_MS = 150;

/* A gentle saturation curve for the soft clip */
const softClipCurve = () => {
  const length = 256;
  const curve = new Float32Array(new ArrayBuffer(length * Float32Array.BYTES_PER_ELEMENT));
  for (let index = 0; index < length; index += 1) {
    curve[index] = Math.tanh(((index / (length - 1)) * 2 - 1) * 2);
  }
  return curve;
};

const whiteNoise = (context: AudioContext) => {
  const buffer = context.createBuffer(
    1,
    Math.round(context.sampleRate * NOISE_SECONDS),
    context.sampleRate
  );
  const samples = buffer.getChannelData(0);
  for (let index = 0; index < samples.length; index += 1) samples[index] = Math.random() * 2 - 1;
  return buffer;
};

/* Moves a parameter through [seconds, value] pairs from `now`, with smooth curves */
const sweep = (param: AudioParam, { now, keys }: { now: number; keys: [number, number][] }) => {
  param.setValueAtTime(keys[0][1], now + keys[0][0]);
  for (const [time, value] of keys.slice(1)) param.exponentialRampToValueAtTime(value, now + time);
};

interface RevVoice {
  carriers: { oscillator: OscillatorNode; ratio: number }[];
  lowpass: BiquadFilterNode;
  gain: GainNode;
}

const createRev = (
  context: AudioContext,
  { destination, noise }: { destination: AudioNode; noise: AudioBuffer }
): RevVoice => {
  const gain = context.createGain();
  gain.gain.value = 0;

  const make = (type: OscillatorType, cents: number) => {
    const oscillator = context.createOscillator();
    oscillator.type = type;
    oscillator.detune.value = cents;
    return oscillator;
  };
  const carriers = [
    { oscillator: make('sawtooth', REV_DETUNE_CENTS.saw), ratio: 1 },
    { oscillator: make('sawtooth', REV_DETUNE_CENTS.sawTwo), ratio: 1 },
    { oscillator: make('square', REV_DETUNE_CENTS.sub), ratio: 0.5 }
  ];

  const shaper = context.createWaveShaper();
  shaper.curve = softClipCurve();
  const lowpass = context.createBiquadFilter();
  lowpass.type = 'lowpass';

  /* A little low rumble under the pitched voices (after the soft clip, so it stays soft) */
  const rumble = context.createBufferSource();
  rumble.buffer = noise;
  rumble.loop = true;
  const rumbleFilter = context.createBiquadFilter();
  rumbleFilter.type = 'lowpass';
  rumbleFilter.frequency.value = REV_RUMBLE_HZ;
  const rumbleGain = context.createGain();
  rumbleGain.gain.value = REV_RUMBLE_GAIN;

  /* An 18 Hz tremolo: the LFO moves the tremolo gain around 1 − depth */
  const tremolo = context.createGain();
  tremolo.gain.value = 1 - TREMOLO_DEPTH;
  const lfo = context.createOscillator();
  lfo.frequency.value = TREMOLO_HZ;
  const lfoDepth = context.createGain();
  lfoDepth.gain.value = TREMOLO_DEPTH;

  for (const { oscillator } of carriers) oscillator.connect(shaper);
  shaper.connect(lowpass);
  lowpass.connect(tremolo);
  rumble.connect(rumbleFilter);
  rumbleFilter.connect(rumbleGain);
  rumbleGain.connect(tremolo);
  tremolo.connect(gain);
  gain.connect(destination);
  lfo.connect(lfoDepth);
  lfoDepth.connect(tremolo.gain);

  for (const { oscillator } of carriers) oscillator.start();
  lfo.start();
  rumble.start();
  return { carriers, lowpass, gain };
};

export const createStartAudio = () => {
  let context: AudioContext | undefined;
  let master: GainNode | undefined;
  let rev: RevVoice | undefined;
  let noise: AudioBuffer | undefined;
  const crowd = createCrowd();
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
    noise = whiteNoise(context);
    rev = createRev(context, { destination: master, noise });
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
    for (const { oscillator, ratio } of rev.carriers) {
      oscillator.frequency.setTargetAtTime(hz * ratio, now, REV_FOLLOW);
    }
    rev.lowpass.frequency.setTargetAtTime(2.5 * hz, now, REV_FOLLOW);
    if (audible) rev.gain.gain.setTargetAtTime(REV_GAIN * level, now, REV_FOLLOW);
    else rev.gain.gain.setTargetAtTime(0, now, REV_SILENCE);
  };

  const beep = () => {
    if (!context || !master) return;
    const now = context.currentTime;
    const end = now + BEEP_LENGTH;

    const tone = context.createOscillator();
    tone.type = 'sine';
    tone.frequency.value = BEEP_HZ;
    const sub = context.createOscillator();
    sub.type = 'sine';
    sub.frequency.value = BEEP_HZ / 2;
    const subGain = context.createGain();
    subGain.gain.value = BEEP_SUB_GAIN;
    const lowpass = context.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = BEEP_LOWPASS_HZ;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(BEEP_GAIN, now + BEEP_ATTACK);
    gain.gain.exponentialRampToValueAtTime(0.001, end);

    tone.connect(lowpass);
    sub.connect(subGain);
    subGain.connect(lowpass);
    lowpass.connect(gain);
    gain.connect(master);
    for (const oscillator of [tone, sub]) {
      oscillator.start(now);
      oscillator.stop(end + 0.01);
    }
  };

  const launch = () => {
    if (!context || !master || !noise) return;
    const now = context.currentTime;
    const end = now + LAUNCH_LENGTH;

    /* The engines: detuned voices on one pitch curve, soft-clipped, with the lowpass opening */
    const shaper = context.createWaveShaper();
    shaper.curve = softClipCurve();
    const lowpass = context.createBiquadFilter();
    lowpass.type = 'lowpass';
    sweep(lowpass.frequency, { now, keys: LAUNCH_CUTOFF_HZ });
    const engines = context.createGain();
    engines.gain.setValueAtTime(0, now);
    engines.gain.linearRampToValueAtTime(LAUNCH_GAIN, now + LAUNCH_ATTACK);
    engines.gain.linearRampToValueAtTime(LAUNCH_GAIN * 0.8, now + LAUNCH_LENGTH * 0.75);
    engines.gain.linearRampToValueAtTime(0, end);
    shaper.connect(lowpass);
    lowpass.connect(engines);
    engines.connect(master);

    for (const { type, ratio, cents } of LAUNCH_VOICES) {
      const voice = context.createOscillator();
      voice.type = type;
      voice.detune.value = cents;
      sweep(voice.frequency, {
        now,
        keys: LAUNCH_PITCH_HZ.map(([time, hz]) => [time, hz * ratio])
      });
      voice.connect(shaper);
      voice.start(now);
      voice.stop(end + 0.05);
    }

    /* A low rumble */
    const rumble = context.createBufferSource();
    rumble.buffer = noise;
    const rumbleFilter = context.createBiquadFilter();
    rumbleFilter.type = 'lowpass';
    rumbleFilter.frequency.value = LAUNCH_RUMBLE_HZ;
    const rumbleGain = context.createGain();
    rumbleGain.gain.setValueAtTime(0, now);
    rumbleGain.gain.linearRampToValueAtTime(LAUNCH_RUMBLE_GAIN, now + LAUNCH_ATTACK);
    rumbleGain.gain.linearRampToValueAtTime(0, end);
    rumble.connect(rumbleFilter);
    rumbleFilter.connect(rumbleGain);
    rumbleGain.connect(master);
    rumble.start(now);
    rumble.stop(end + 0.05);

    /* A brief, quiet wheelspin hiss */
    const spin = context.createBufferSource();
    spin.buffer = noise;
    const spinFilter = context.createBiquadFilter();
    spinFilter.type = 'bandpass';
    spinFilter.frequency.value = SPIN_HZ;
    const spinGain = context.createGain();
    spinGain.gain.setValueAtTime(0, now);
    spinGain.gain.linearRampToValueAtTime(SPIN_GAIN, now + SPIN_ATTACK);
    spinGain.gain.linearRampToValueAtTime(0, now + SPIN_LENGTH);
    spin.connect(spinFilter);
    spinFilter.connect(spinGain);
    spinGain.connect(master);
    spin.start(now);
    spin.stop(now + SPIN_LENGTH + 0.05);

    launchEnds = end + 0.05;

    /* The rev hands over to the launch */
    rev?.gain.gain.setTargetAtTime(0, now, REV_SILENCE);
  };

  /* Loads the crowd, once there is a context to decode it: harmless to call again */
  const loadCrowd = () => {
    if (context) crowd.load(context);
  };

  /* Plays the crowd from `offset` seconds into its recording, or (null) fades it out */
  const setCrowd = (offset: number | null) => {
    if (context && master) crowd.set(offset, { context, destination: master });
  };

  const close = () => {
    cancelSuspend();
    crowd.close();
    const closing = context;
    launchEnds = 0;
    context = undefined;
    master = undefined;
    rev = undefined;
    noise = undefined;
    if (closing && closing.state !== 'closed') void closing.close();
  };

  return {
    unlock,
    suspend,
    setMuted,
    setRev,
    beep,
    launch,
    loadCrowd,
    crowdReady: crowd.ready,
    setCrowd,
    close
  };
};

export type StartAudio = ReturnType<typeof createStartAudio>;
