'use client';

import { useId, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { SegmentedControl } from '~/components/ui';
import { FEED_BUTTON_ID, FEED_PANEL_ID } from '~/constants';
import { feedCountAt } from '~/lib/replay';
import { useReplayStore } from '~/state/replay';
import { FeedRow } from '../FeedRow';
import { PopUpCardsSwitch } from '../PopUpCardsSwitch';
import { RadioAutoPlaySwitch } from '../RadioAutoPlaySwitch';
import { ReplayPanel } from '../ReplayPanel';
import { FEED_FILTERS, FeedFilter, NOTHING_YET, NOTHING_YET_QUALIFYING } from './constants';

/*
 * The race feed, in the driver panel's place: everything race control and the drivers said and
 * what happened on track, up to the replay's moment and nothing later, newest first. The filter
 * is kept while the page is open, closed or not.
 */
export const FeedPanel = () => {
  const open = useReplayStore(s => s.feedOpen);
  const [filter, setFilter] = useState<FeedFilter>('all');

  return open ? <OpenFeed filter={filter} onFilterChange={setFilter} /> : null;
};

interface OpenFeedProps {
  filter: FeedFilter;
  onFilterChange: (filter: FeedFilter) => void;
}

const OpenFeed = ({ filter, onFilterChange }: OpenFeedProps) => {
  const { feed, name, isQualifying, drivers, count, jumped, keyboard, toggleFeed } = useReplayStore(
    useShallow(s => ({
      feed: s.feed,
      name: s.session.feedName,
      isQualifying: s.timeline.qualifying !== undefined,
      drivers: s.timeline.drivers,
      // The store changes at least once a second while playing, and at every seek
      count: feedCountAt(s.feed, s.clock.get()),
      jumped: s.jumped,
      keyboard: s.feedByKeyboard,
      toggleFeed: s.toggleFeed
    }))
  );
  const headingId = useId();
  // What had already happened as the panel opened or was filtered is just there; the rest arrives
  const [settled, setSettled] = useState({ filter, count });
  if (settled.filter !== filter) setSettled({ filter, count });
  const events = feed
    .slice(0, count)
    .filter(event => filter === 'all' || event.kind === filter)
    .toReversed();
  const hasRadio = feed.some(event => event.kind === 'radio');

  return (
    <ReplayPanel
      id={FEED_PANEL_ID}
      headingId={headingId}
      shown="feed"
      keyboard={keyboard}
      onClose={toggleFeed}
      openerId={FEED_BUTTON_ID}>
      <div className="flex h-full flex-col gap-3 p-3 sm:p-4">
        {/* Clear of the panel's Close button. Phones: both switches on one row under the heading */}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 sm:pr-10">
          <h2
            id={headingId}
            className="font-display text-lg leading-tight font-bold tracking-wide uppercase italic max-sm:w-full max-sm:pr-10">
            {name}
          </h2>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3 sm:gap-x-5">
            <PopUpCardsSwitch />
            {hasRadio ? <RadioAutoPlaySwitch /> : null}
          </div>
        </div>
        <SegmentedControl
          aria-label="Show"
          size="sm"
          value={filter}
          onValueChange={onFilterChange}
          options={FEED_FILTERS}
          className="max-w-full max-sm:w-full max-sm:auto-cols-auto [&_label]:px-2 sm:[&_label]:px-3.5"
        />
        <div
          // Focusable so the keyboard can scroll it
          tabIndex={0}
          role="region"
          aria-label="Events"
          className="min-h-0 flex-1 overflow-y-auto rounded-sm focus-visible:focus-ring-inset">
          {events.length > 0 ? (
            <ol>
              {events.map(event => (
                <FeedRow
                  key={event.id}
                  event={event}
                  driver={drivers.find(({ number }) => number === event.driver)}
                  arriving={!jumped && Number(event.id) >= settled.count}
                />
              ))}
            </ol>
          ) : (
            <p className="py-2 text-sm text-pretty text-muted">
              {(isQualifying ? NOTHING_YET_QUALIFYING : NOTHING_YET)[filter]}
            </p>
          )}
        </div>
      </div>
    </ReplayPanel>
  );
};
