import { PitSpan, Span } from './decode';

/* A penalty waiting to be served, from its message until it is (else to the flag) */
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

/* Given without an incident, so such a penalty settles none that is open for something else */
const SEPARATE_OFFENCE = /TRACK LIMITS|SPEEDING/;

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
 * and the turn pick which one a decision is about. An update or a correction takes the place of
 * the investigation it is about, whose cars it may change.
 *
 * A penalty ends as the car leaves the stop it is served at. "PENALTY SERVED" comes minutes later,
 * so it only says which stop that was: the last one before it. Race control sent none in 2024 and
 * misses some since; then it is the next stop, where almost all are served.
 */
export const stewardSpans = (
  messages: { time: number; message: string }[],
  { chequered, stops }: { chequered: number; stops: (PitSpan & { driver: number })[] }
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
      // The stewards may word it differently from the investigation, but these need none
      const isSeparate = SEPARATE_OFFENCE.test(reasonIn(message));
      const about = open.filter(
        own => own.cars.includes(driver) && (!isSeparate || own.reason === reasonIn(message))
      );
      decide(about, { message, time });
    } else if (/UNDER INVESTIGATION/.test(message)) {
      const reason = reasonIn(message);
      const turn = turnIn(message);
      if (/UPDATE|CORRECTION/.test(message)) {
        const replaced = open.findLast(
          own =>
            own.turn === turn && own.reason === reason && own.cars.some(car => cars.includes(car))
        );
        if (replaced) replaced.to = time;
      }
      incidents.push({ cars, reason, turn, from: time, to: null });
    } else if (/NO FURTHER|AFTER THE (RACE|SPRINT)|REPRIMAND|WARNING FOR/.test(message)) {
      decide(
        open.filter(own => sameCars(own.cars, cars)),
        { message, time }
      );
    }
  }

  for (const penalty of penalties) {
    const own = stops.filter(
      ({ driver, from }) => driver === penalty.driver && from > penalty.from
    );
    const stop = served.has(penalty) ? own.findLast(({ to }) => to <= penalty.to) : own[0];
    if (stop) penalty.to = Math.min(stop.to, chequered);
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
