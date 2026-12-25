import { DecodedTimeline } from './decode';
import { lastAtOrBefore, lastTimedAtOrBefore } from './interpolate';
import { FeedTone, isMajorMessage, raceControlText, raceControlTone } from './raceControlText';
import { lapAt } from './status';

export type FeedKind = 'control' | 'radio' | 'track';

/* One line of the race feed */
export interface FeedEvent {
  id: string;
  /* Seconds from t0 */
  time: number;
  kind: FeedKind;
  tone: FeedTone;
  /* The leader's lap; 0 before lights out */
  lap: number;
  /* When it was, in place of the lap: "Q2 8:12" in qualifying */
  at?: string;
  text: string;
  /* The driver on the radio; null for anything else */
  driver: number | null;
  /* The clip's MP3; null for anything but radio */
  url: string | null;
  /* It gets a card over the map as the replay plays through it. The rest are in the feed only */
  card: boolean;
  /* Everyone is told it: its card gives way to nothing lesser ("Final lap") */
  landmark?: boolean;
}

export type Draft = Pick<FeedEvent, 'time' | 'kind' | 'text'> & Partial<FeedEvent>;

/* Passes for the points get a card; those further back are in the feed only */
const CARD_PLACES = 10;

/* A stop this long (seconds) was no tyre change: a repair, or a wait in the lane under a red flag */
const LONGEST_STOP = 60;

/* Each car's code by its number */
export const driverCodes = ({ drivers }: DecodedTimeline) => {
  const codes = new Map(drivers.map(driver => [driver.number, driver.code]));
  return (driver: number) => codes.get(driver) ?? `Car ${driver}`;
};

/* Cars that stopped before the flag, and when: the moment the tower shows them out */
export const retirements = ({ classification, progress, chequered }: DecodedTimeline) =>
  classification
    .filter(({ status }) => status !== 'finished' && status !== 'dns')
    .map(({ driver }) => ({ driver, time: (progress[driver]?.length ?? 0) - 1 }))
    .filter(({ time }) => time > 0 && time < chequered);

/* The pit visits made while the race was running (cars wait in the lane under a red flag) */
export const racingStops = ({
  pits,
  trackStatus,
  lightsOut
}: Pick<DecodedTimeline, 'pits' | 'trackStatus' | 'lightsOut'>) =>
  Object.entries(pits).flatMap(([driver, visits]) =>
    visits
      .filter(
        ({ from, to }) =>
          from > lightsOut &&
          !trackStatus.some(span => span.kind === 'red' && from < span.to && to > span.from)
      )
      .map(visit => ({ driver: Number(driver), ...visit }))
  );

/* The places whose passes and stops are key moments */
export const TOP_PLACES = 3;

/* The stops made by a car in the top three, as it enters the pit lane */
export const topStops = (timeline: DecodedTimeline) => {
  const code = driverCodes(timeline);
  return racingStops(timeline).flatMap(({ driver, from }) => {
    const { times, positions } = timeline.positions[driver] ?? { times: [], positions: [] };
    const place = positions[lastAtOrBefore(times, from)] ?? Infinity;
    return place <= TOP_PLACES ? [{ time: from, text: `${code(driver)} pits from P${place}` }] : [];
  });
};

const stopText = (stopped: number | null) =>
  stopped === null || stopped > LONGEST_STOP ? '' : `, ${stopped.toFixed(1)}s stop`;

/* What race control said and team radio: in the feed of every kind of session */
export const saidEvents = (timeline: DecodedTimeline): Draft[] => {
  const code = driverCodes(timeline);
  return [
    ...timeline.raceControl.map(({ time, message }) => ({
      time,
      kind: 'control' as const,
      text: raceControlText(message),
      tone: raceControlTone(message),
      card: isMajorMessage(message)
    })),
    ...timeline.radio.map(({ time, driver, url }) => ({
      time,
      kind: 'radio' as const,
      text: code(driver),
      driver,
      url,
      card: true
    }))
  ];
};

/* The drafts as the feed's events, oldest first */
export const toFeed = (drafts: Draft[], timeline: DecodedTimeline): FeedEvent[] =>
  drafts
    .toSorted((a, b) => a.time - b.time)
    .map((event, index) => ({
      id: String(index),
      tone: 'neutral',
      driver: null,
      url: null,
      card: false,
      lap: event.time < timeline.lightsOut ? 0 : lapAt(timeline, event.time),
      ...event
    }));

/* A race shorter than this has no "laps to go" cards */
const SHORTEST_COUNTDOWN = 10;
const LAPS_TO_GO = 5;

/*
 * "5 laps to go" and "Final lap", as the leader starts them. A race stopped for good under a red
 * flag has neither: its last lap was only known afterwards.
 */
const lapCards = ({ totalLaps, leaderLaps, trackStatus, chequered }: DecodedTimeline): Draft[] => {
  const reds = trackStatus.filter(({ kind }) => kind === 'red');
  const stoppedForGood = reds.some(({ to }) => to >= chequered);
  if (totalLaps < SHORTEST_COUNTDOWN || stoppedForGood) return [];
  const card = { kind: 'track' as const, card: true, landmark: true };
  const toGo = leaderLaps.at(totalLaps - LAPS_TO_GO);
  const last = leaderLaps.at(totalLaps - 1);
  const underRed = (time: number) => reds.some(({ from, to }) => from <= time && time < to);
  return [
    ...(toGo !== undefined && !underRed(toGo)
      ? [{ ...card, time: toGo, text: `${LAPS_TO_GO} laps to go` }]
      : []),
    ...(last !== undefined ? [{ ...card, time: last, text: 'Final lap' }] : [])
  ];
};

/*
 * The race's story, oldest first: what race control said, team radio, and what happened on track.
 * Each event's text says only what was known at its time, since the feed shows it from then on.
 */
export const raceFeed = (timeline: DecodedTimeline): FeedEvent[] => {
  const code = driverCodes(timeline);
  const events: Draft[] = [
    ...saidEvents(timeline),
    ...timeline.overtakes.map(({ time, driver, overtaken, position }) => ({
      time,
      kind: 'track' as const,
      text: `${code(driver)} passes ${code(overtaken)} for P${position}`,
      card: position <= CARD_PLACES
    })),
    ...retirements(timeline).map(({ time, driver }) => ({
      time,
      kind: 'track' as const,
      text: `${code(driver)} is out of the race`,
      tone: 'red' as const,
      card: true
    })),
    ...lapCards(timeline),
    ...topStops(timeline).map(stop => ({ ...stop, kind: 'track' as const, card: true })),
    // Told as the car leaves, when its stop is known
    ...racingStops(timeline).map(({ to, driver, stopped }) => ({
      time: to,
      kind: 'track' as const,
      text: `${code(driver)} leaves the pits${stopText(stopped)}`
    }))
  ];
  return toFeed(events, timeline);
};

/* How many of the feed's events have happened by `time` */
export const feedCountAt = (feed: FeedEvent[], time: number) => lastTimedAtOrBefore(feed, time) + 1;
