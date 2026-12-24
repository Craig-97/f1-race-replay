import { ReplayTimelinePhase } from '~/hooks';
import { ReplayErrorKind } from '~/lib/replay/query';

interface LoaderCopy {
  title: string;
  detail?: string;
  /* A first build's rough stage */
  step?: string;
}

// After this long the request is building the replay, not just downloading it
const BUILDING_AFTER = 4;

/*
 * Rough stages of a first build (15-60 s): OpenF1 downloads, then placing the cars, then the
 * encoding. Timed guesses to show the wait is moving, not progress reports.
 */
const BUILD_STEPS: [number, string][] = [
  [BUILDING_AFTER, 'Downloading the timing and every car’s positions from OpenF1…'],
  [20, 'Placing every car on the track, lap by lap…'],
  [40, 'Nearly there: packing the timeline…']
];

const BUILDING = 'Building this replay for the first time.';
const BUILDING_DETAIL = 'This takes up to a minute, then it’s instant for everyone.';

const RETRYING: Partial<Record<ReplayErrorKind, string>> = {
  building: 'Lots of people are building replays right now. Retrying…',
  network: 'Can’t reach the server. Retrying…'
};

const ERROR_DETAIL: Partial<Record<ReplayErrorKind, string>> = {
  'not-replayable': 'The data for this session isn’t complete enough to replay yet.',
  version: 'This page is out of date. Reload it to get the latest version.'
};

/* What the loader says for the request's phase, and for how long it has been waiting */
export const loaderCopy = ({
  phase,
  errorKind,
  seconds
}: {
  phase: Exclude<ReplayTimelinePhase, 'ready'>;
  errorKind?: ReplayErrorKind;
  seconds: number;
}): LoaderCopy => {
  if (phase === 'error') {
    return {
      title: 'Couldn’t load this replay.',
      detail: errorKind ? ERROR_DETAIL[errorKind] : undefined
    };
  }
  if (phase === 'retrying') {
    return { title: RETRYING[errorKind ?? 'building'] ?? RETRYING.building! };
  }
  if (seconds < BUILDING_AFTER) return { title: 'Loading replay…' };
  const step = BUILD_STEPS.findLast(([after]) => seconds >= after)![1];
  return { title: BUILDING, detail: BUILDING_DETAIL, step };
};
