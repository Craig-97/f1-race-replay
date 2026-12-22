import { RaceControlMessage } from './inputs';
import { TrackStatusKind } from './types';

/* Epoch ms */
export interface TrackStatusPeriod {
  from: number;
  to: number;
  kind: TrackStatusKind;
}

/* A flag for the whole track, of one of the given colours */
export const isTrackFlag = (message: RaceControlMessage, flags: string[]) =>
  message.category === 'Flag' && message.scope === 'Track' && flags.includes(message.flag ?? '');

// Race control wrote "VIRTUAL SAFETY CAR …" until 2025 and "VSC …" from 2026
const VSC_DEPLOYED = /\b(VIRTUAL SAFETY CAR|VSC) DEPLOYED\b/;
const VSC_ENDING = /\b(VIRTUAL SAFETY CAR|VSC) ENDING\b/;
// A Safety Car start (2025 Belgium): announced before lights out, ended by the start itself
const SAFETY_CAR_START = 'RACE WILL START BEHIND THE SAFETY CAR';
// The whole message: "RACE WILL RESUME AT 14:06 - ROLLING START PROCEDURE" only announces it
const START_AFTER_SAFETY_CAR = /^(ROLLING|STANDING) START$/;
const SAFETY_CAR_IN = 'SAFETY CAR IN THIS LAP';

/*
 * Safety Car, Virtual Safety Car and red-flag periods from race control, between lights out
 * and the chequered flag (which closes anything still open). A Safety Car or VSC already
 * open at lights out (deployed before a wet start) carries into the race from lights out.
 * - VSC: "VIRTUAL SAFETY CAR DEPLOYED" or "VSC DEPLOYED" until "… ENDING".
 * - SC: "SAFETY CAR DEPLOYED" until the next green or "TRACK CLEAR" flag for the whole track
 *   (but not the green for the pit exit opening before the start).
 * - SC start: "RACE WILL START BEHIND THE SAFETY CAR" until "ROLLING START" (or "STANDING
 *   START"), or a green or clear flag as for any Safety Car.
 * - SC into a standing start: "SAFETY CAR IN THIS LAP" before lights out ends a Safety Car open
 *   then at lights out, so the race gets none. After lights out the message changes nothing.
 * - Red: a red track flag until the next green / clear flag or "SESSION STARTED".
 * A new period closes the one before it (a red flag during a Safety Car, or a VSC upgraded to a
 * Safety Car without an ENDING message, like 2026 Kuala Lumpur's lap 43-45).
 */
export const trackStatusPeriods = (
  messages: RaceControlMessage[],
  { lightsOut, end }: { lightsOut: number; end: number }
) => {
  const periods: TrackStatusPeriod[] = [];
  let open: { from: number; kind: TrackStatusKind } | undefined;
  // The open Safety Car was called in before lights out: the race takes a standing start
  let inBeforeStart = false;
  let chequered: number | undefined;

  const close = (time: number) => {
    // A Safety Car or VSC from before lights out counts from lights out. A red flag can't be:
    // the race doesn't start under one, so its end was missed
    const carried = open !== undefined && open.from < lightsOut;
    const from = Math.max(open?.from ?? Infinity, lightsOut);
    const to = inBeforeStart ? Math.min(time, lightsOut) : time;
    if (open && to > from && !(carried && open.kind === 'red')) {
      periods.push({ ...open, from, to });
    }
    open = undefined;
    inBeforeStart = false;
  };
  const start = (time: number, kind: TrackStatusKind) => {
    close(time);
    open = { from: time, kind };
  };

  for (const message of messages.toSorted((a, b) => a.time - b.time)) {
    if (chequered !== undefined) continue;
    const text = message.message.toUpperCase();

    if (isTrackFlag(message, ['CHEQUERED'])) {
      // A flag before lights out (a warm-up lap) isn't the race's end
      if (message.time < lightsOut) continue;
      close(message.time);
      chequered = message.time;
    } else if (isTrackFlag(message, ['RED'])) {
      start(message.time, 'red');
    } else if (message.category === 'SafetyCar' && VSC_DEPLOYED.test(text)) {
      start(message.time, 'vsc');
    } else if (message.category === 'SafetyCar' && VSC_ENDING.test(text)) {
      if (open?.kind === 'vsc') close(message.time);
    } else if (message.category === 'SafetyCar' && text.includes('SAFETY CAR DEPLOYED')) {
      start(message.time, 'sc');
    } else if (message.category === 'SafetyCar' && text.includes(SAFETY_CAR_IN)) {
      if (open?.kind === 'sc' && message.time < lightsOut) inBeforeStart = true;
    } else if (message.category === 'Other' && text.includes(SAFETY_CAR_START)) {
      start(message.time, 'sc');
    } else if (message.category === 'Other' && START_AFTER_SAFETY_CAR.test(text.trim())) {
      if (open?.kind === 'sc') close(message.time);
    } else if (isTrackFlag(message, ['GREEN', 'CLEAR'])) {
      // Before the start, "GREEN LIGHT - PIT EXIT OPEN" sends the cars out behind the Safety Car
      const pitExit = message.time < lightsOut && text.includes('PIT EXIT');
      if ((open?.kind === 'sc' && !pitExit) || open?.kind === 'red') close(message.time);
    } else if (message.category === 'SessionStatus' && text === 'SESSION STARTED') {
      if (open?.kind === 'red') close(message.time);
    }
  }
  close(chequered ?? end);
  return { periods, chequered };
};
