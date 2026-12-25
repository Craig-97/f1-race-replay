import { Span } from './decode';

/* A penalty waiting to be served, from its message to "PENALTY SERVED" (else to the flag) */
export interface PenaltySpan extends Span {
  driver: number;
  kind: 'time' | 'drive-through' | 'stop-go';
  /* Added to the race time; 0 for the other kinds */
  seconds: number;
}

/* A car under investigation, until the stewards decide */
export interface InvestigationSpan extends Span {
  driver: number;
}

/*
 * Some decisions never reach race control's messages. Of the 201 that did in the committed races,
 * the slowest took 20 minutes, so an investigation isn't shown for longer than this (seconds)
 */
const LONGEST_INVESTIGATION = 25 * 60;

/* "4 (NOR)" */
const CAR = /\b(\d+) \([A-Z][A-Z0-9]{1,2}\)/g;
/* "(12:02:45)", closing some messages */
const CLOSING_TIME = /\s*\(?\b\d\d:\d\d:\d\d\b\)?(\s*\(PIT\))?$/;

const carsIn = (message: string) => [...message.matchAll(CAR)].map(([, number]) => Number(number));

/* "TRACK LIMITS", after the first dash: ties a decision to what was investigated */
const reasonIn = (message: string) =>
  message
    .replace(CLOSING_TIME, '')
    .split(/ [-–] /)
    .slice(1)
    .filter(part => part !== 'UNDER INVESTIGATION')
    .join(' - ');

const turnIn = (message: string) => /TURN (\d+)/.exec(message)?.[1];

const penaltyIn = (message: string): Pick<PenaltySpan, 'kind' | 'seconds'> | null => {
  if (/DRIVE[- ]THROUGH PENALTY/.test(message)) return { kind: 'drive-through', seconds: 0 };
  if (/STOP.{1,5}GO PENALTY/.test(message)) return { kind: 'stop-go', seconds: 0 };
  const time = /(\d+) SECOND TIME PENALTY/.exec(message);
  return time ? { kind: 'time', seconds: Number(time[1]) } : null;
};

interface Incident {
  cars: number[];
  reason: string;
  turn: string | undefined;
  from: number;
  to: number | null;
}

const sameCars = (a: number[], b: number[]) =>
  a.length === b.length && a.every(car => b.includes(car));

/*
 * What the stewards had open during the race, from race control's messages (oldest first).
 * An investigation ends with a penalty for one of its cars, or a message for the same cars that
 * there is nothing further or that it waits until after the race. With several open, the reason
 * and the turn pick which one a decision is about.
 */
export const stewardSpans = (
  messages: { time: number; message: string }[],
  { chequered }: { chequered: number }
) => {
  const penalties: PenaltySpan[] = [];
  const served = new Set<PenaltySpan>();
  const incidents: Incident[] = [];

  const decide = (open: Incident[], { message, time }: { message: string; time: number }) => {
    const reason = reasonIn(message);
    const turn = turnIn(message);
    const incident =
      open.find(own => own.turn === turn && own.reason === reason) ??
      open.find(own => own.reason === reason) ??
      open.find(own => own.turn === turn) ??
      open[0];
    if (incident) incident.to = time;
  };

  for (const { time, message } of messages) {
    if (time > chequered) break;
    const cars = carsIn(message);
    if (cars.length === 0) continue;
    const [driver] = cars;
    const open = incidents.filter(({ to }) => to === null);

    if (/PENALTY SERVED/.test(message)) {
      const what = penaltyIn(message);
      const waiting = penalties.filter(own => own.driver === driver && !served.has(own));
      const penalty =
        waiting.find(own => own.kind === what?.kind && own.seconds === what.seconds) ?? waiting[0];
      if (penalty) {
        penalty.to = time;
        served.add(penalty);
      }
    } else if (/PENALTY FOR CAR/.test(message)) {
      const penalty = penaltyIn(message);
      if (penalty) penalties.push({ driver, from: time, to: chequered, ...penalty });
      // A penalty for something never announced as investigated leaves the others open
      const reason = reasonIn(message);
      const about = open.filter(
        own => own.cars.includes(driver) && (!own.reason || !reason || own.reason === reason)
      );
      decide(about, { message, time });
    } else if (/UNDER INVESTIGATION/.test(message)) {
      incidents.push({
        cars,
        reason: reasonIn(message),
        turn: turnIn(message),
        from: time,
        to: null
      });
    } else if (/NO FURTHER|AFTER THE (RACE|SPRINT)|REPRIMAND|WARNING FOR/.test(message)) {
      decide(
        open.filter(own => sameCars(own.cars, cars)),
        { message, time }
      );
    }
  }

  const investigations = incidents.flatMap(({ cars, from, to }) =>
    cars.map((driver): InvestigationSpan => ({
      driver,
      from,
      to: Math.min(to ?? chequered, from + LONGEST_INVESTIGATION)
    }))
  );
  return { penalties, investigations };
};

const isOpen = ({ from, to }: Span, time: number) => from <= time && time < to;

/*
 * The penalty a car still has to serve: "5s", waiting ones added up, or "DT" / "SG" for a
 * drive-through or a stop-go, which costs more and comes first. Null for none.
 */
export const penaltyAt = (
  penalties: PenaltySpan[],
  { driver, time }: { driver: number; time: number }
) => {
  const own = penalties.filter(penalty => penalty.driver === driver && isOpen(penalty, time));
  if (own.length === 0) return null;
  if (own.some(({ kind }) => kind === 'stop-go')) return 'SG';
  if (own.some(({ kind }) => kind === 'drive-through')) return 'DT';
  return `${own.reduce((total, { seconds }) => total + seconds, 0)}s`;
};

export const investigatedAt = (
  investigations: InvestigationSpan[],
  { driver, time }: { driver: number; time: number }
) => investigations.some(own => own.driver === driver && isOpen(own, time));
