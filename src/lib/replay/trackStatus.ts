import { RaceControlMessage } from './inputs';
import { TrackStatusKind } from './types';

/* Epoch ms */
export interface TrackStatusPeriod {
  from: number;
  to: number;
  kind: TrackStatusKind;
}

const isTrackFlag = (message: RaceControlMessage, flags: string[]) =>
  message.category === 'Flag' && message.scope === 'Track' && flags.includes(message.flag ?? '');

/*
 * Safety Car, Virtual Safety Car and red-flag periods from race control, between lights out
 * and the chequered flag (which closes anything still open).
 * - VSC: "VIRTUAL SAFETY CAR DEPLOYED" until "VIRTUAL SAFETY CAR ENDING".
 * - SC: "SAFETY CAR DEPLOYED" until the next green or "TRACK CLEAR" flag for the whole track.
 * - Red: a red track flag until the next green / clear flag or "SESSION STARTED".
 * A new period closes the one before it (a red flag during a Safety Car, say).
 */
export const trackStatusPeriods = (
  messages: RaceControlMessage[],
  { lightsOut, end }: { lightsOut: number; end: number }
) => {
  const periods: TrackStatusPeriod[] = [];
  let open: { from: number; kind: TrackStatusKind } | undefined;
  let chequered: number | undefined;

  const close = (time: number) => {
    if (open && time > open.from) periods.push({ ...open, to: time });
    open = undefined;
  };
  const start = (time: number, kind: TrackStatusKind) => {
    close(time);
    open = { from: time, kind };
  };

  for (const message of messages.toSorted((a, b) => a.time - b.time)) {
    if (message.time < lightsOut || chequered !== undefined) continue;
    const text = message.message.toUpperCase();

    if (isTrackFlag(message, ['CHEQUERED'])) {
      close(message.time);
      chequered = message.time;
    } else if (isTrackFlag(message, ['RED'])) {
      start(message.time, 'red');
    } else if (message.category === 'SafetyCar' && text.includes('VIRTUAL SAFETY CAR DEPLOYED')) {
      start(message.time, 'vsc');
    } else if (message.category === 'SafetyCar' && text.includes('VIRTUAL SAFETY CAR ENDING')) {
      if (open?.kind === 'vsc') close(message.time);
    } else if (message.category === 'SafetyCar' && text.includes('SAFETY CAR DEPLOYED')) {
      start(message.time, 'sc');
    } else if (isTrackFlag(message, ['GREEN', 'CLEAR'])) {
      if (open?.kind === 'sc' || open?.kind === 'red') close(message.time);
    } else if (message.category === 'SessionStatus' && text === 'SESSION STARTED') {
      if (open?.kind === 'red') close(message.time);
    }
  }
  close(chequered ?? end);
  return { periods, chequered };
};
