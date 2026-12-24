import { SegmentedOption } from '~/components/ui';
import { FeedKind } from '~/lib/replay';

export type FeedFilter = 'all' | FeedKind;

export const FEED_FILTERS: SegmentedOption<FeedFilter>[] = [
  { value: 'all', label: 'All' },
  { value: 'control', label: 'Race control' },
  { value: 'radio', label: 'Radio' },
  { value: 'track', label: 'On track' }
];

/* Shown while nothing under the filter has happened yet */
export const NOTHING_YET: Record<FeedFilter, string> = {
  all: 'Nothing has happened yet. Press Play and it fills up as the race goes on.',
  control: 'Nothing from race control yet.',
  radio: 'No team radio yet.',
  track: 'No passes, stops or retirements yet.'
};

export const NOTHING_YET_QUALIFYING: Record<FeedFilter, string> = {
  ...NOTHING_YET,
  all: 'Nothing has happened yet. Press Play and it fills up as the session goes on.',
  track: 'No fastest laps yet.'
};
