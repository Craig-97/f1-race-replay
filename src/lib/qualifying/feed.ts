import {
  DecodedTimeline,
  Draft,
  driverCodes,
  FeedEvent,
  joinMoments,
  Moment,
  saidEvents,
  toFeed,
  TRACK_STATUS_LABELS
} from '~/lib/replay';
import { formatLapTime } from '~/lib/season/resultTime';
import { clockAt, partName, qualifyingOf } from './clock';
import { lastPartOf } from './tower';

// Race control's log of the session's state, which its flags and lights have just said
const ECHO = /^Session (started|aborted|finished)$/;

const seconds = (tenths: number) => tenths / 10;

const lapTime = (ms: number) => formatLapTime(ms / 1000);

/* Each time the part's fastest lap is beaten; one deleted later still was the fastest until then */
const fastestLaps = (timeline: DecodedTimeline) => {
  const { parts, times } = qualifyingOf(timeline);
  return parts.flatMap(({ start, settled }) => {
    const bests = new Map<number, number | null>();
    return times.flatMap(([at, driver, best]) => {
      if (at < start || at > settled) return [];
      const others = [...bests].flatMap(([own, ms]) => (own === driver || ms === null ? [] : ms));
      const before = bests.get(driver) ?? Infinity;
      bests.set(driver, best);
      const isFastest = best !== null && best < Math.min(before, ...others);
      return isFastest ? [{ time: seconds(at), driver, best }] : [];
    });
  });
};

/* Who goes no further, once a part's last lap is over */
const knockouts = (timeline: DecodedTimeline) => {
  const qualifying = qualifyingOf(timeline);
  const code = driverCodes(timeline);
  return qualifying.parts.slice(0, -1).map(({ settled }, part) => ({
    time: seconds(settled),
    text: `Out in ${partName(qualifying, part)}: ${qualifying.results
      .filter(result => lastPartOf(result) === part)
      .map(([driver]) => code(driver))
      .join(', ')}`
  }));
};

/* The session's story, as `raceFeed` tells a race's: "Q2 8:12" in place of the lap */
export const qualifyingFeed = (timeline: DecodedTimeline): FeedEvent[] => {
  const code = driverCodes(timeline);
  const events: Draft[] = [
    ...saidEvents(timeline).filter(({ text }) => !ECHO.test(text)),
    ...fastestLaps(timeline).map(({ time, driver, best }) => ({
      time,
      kind: 'track' as const,
      text: `${code(driver)} goes fastest: ${lapTime(best)}`,
      card: true
    })),
    ...qualifyingOf(timeline).stopped.map(([at, driver]) => ({
      time: seconds(at),
      kind: 'track' as const,
      text: `${code(driver)} stops on track`,
      tone: 'red' as const,
      card: true
    })),
    ...knockouts(timeline).map(event => ({ ...event, kind: 'track' as const, card: true }))
  ];
  return toFeed(events, timeline).map(event => {
    const { name, left } = clockAt(timeline, event.time);
    return { ...event, at: `${name} ${left}` };
  });
};

/* The start of each part, the red flags and each new fastest lap */
export const qualifyingMoments = (timeline: DecodedTimeline): Moment[] => {
  const qualifying = qualifyingOf(timeline);
  const code = driverCodes(timeline);
  return joinMoments([
    ...qualifying.parts.map(({ start }, part) => ({
      time: seconds(start),
      text: `${partName(qualifying, part)} starts`
    })),
    ...timeline.trackStatus.map(({ from, kind }) => ({
      time: from,
      text: TRACK_STATUS_LABELS[kind]
    })),
    ...fastestLaps(timeline).map(({ time, driver, best }) => ({
      time,
      text: `${code(driver)} goes fastest: ${lapTime(best)}`
    }))
  ]);
};
