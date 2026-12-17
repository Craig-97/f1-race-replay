import { ReplayTimeline } from './types';

export const LIGHT_COUNT = 5;
/* The gantry arrives this long before the first light */
const ENTER_LEAD = 0.6;
/* Seconds from the first light to the last (one a second) */
const LIGHTS_SPAN = LIGHT_COUNT - 1;
/* The gantry stays this long after lights out */
const LEAVE_DELAY = 1;
/* The longest clock step that counts as playback rather than a seek (250 ms frame at 2x) */
const MAX_PLAYBACK_STEP = 1;

export interface StartLightsTiming {
  /* Seconds the five lights are held before they go out */
  hold: number;
  firstLight: number;
  lightsOut: number;
  enter: number;
  leave: number;
}

export interface StartLightsState {
  shown: boolean;
  /* Lit columns, 0 to 5 */
  lit: number;
  /* Lights have just gone out and the gantry is about to leave */
  out: boolean;
}

export type StartCue = 'beep' | 'launch';

/*
 * Fixed per race (render can't use Math.random, and a seek must show the same sequence): 0.2–3.0 s
 */
export function startLightsTiming(
  timeline: Pick<ReplayTimeline, 'sessionKey' | 'lightsOut'>
): StartLightsTiming {
  /* 0.2 + (key % 15) × 0.2, written so the float comes out exact */
  const hold = (1 + (timeline.sessionKey % 15)) / 5;
  const lightsOut = timeline.lightsOut;
  const firstLight = lightsOut - hold - LIGHTS_SPAN;
  return {
    hold,
    firstLight,
    lightsOut,
    enter: firstLight - ENTER_LEAD,
    leave: lightsOut + LEAVE_DELAY
  };
}

function lightTime(timing: StartLightsTiming, light: number) {
  return timing.firstLight + light;
}

export function startLightsAt(timing: StartLightsTiming, time: number): StartLightsState {
  if (time < timing.enter || time >= timing.leave) return { shown: false, lit: 0, out: false };
  if (time >= timing.lightsOut) return { shown: true, lit: 0, out: true };

  let lit = 0;
  for (let light = 0; light < LIGHT_COUNT; light += 1) {
    if (time >= lightTime(timing, light)) lit = light + 1;
  }
  return { shown: true, lit, out: false };
}

/* Engine rev, 0 to 1 and building (ease-in) from the gantry's entrance to lights out */
export function revLevelAt(timing: StartLightsTiming, time: number): number {
  if (time < timing.enter || time >= timing.lightsOut) return 0;
  const progress = (time - timing.enter) / (timing.lightsOut - timing.enter);
  return progress * progress;
}

/* The cues crossed in (from, to]. A seek (backwards, or more than a second) plays nothing. */
export function startCues(
  timing: StartLightsTiming,
  { from, to }: { from: number; to: number }
): StartCue[] {
  const step = to - from;
  if (step <= 0 || step > MAX_PLAYBACK_STEP) return [];

  const cues: StartCue[] = [];
  for (let light = 0; light < LIGHT_COUNT; light += 1) {
    const time = lightTime(timing, light);
    if (time > from && time <= to) cues.push('beep');
  }
  if (timing.lightsOut > from && timing.lightsOut <= to) cues.push('launch');
  return cues;
}
