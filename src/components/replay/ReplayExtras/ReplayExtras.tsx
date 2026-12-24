'use client';

import { useShallow } from 'zustand/react/shallow';
import { FEED_BUTTON_ID, FEED_PANEL_ID } from '~/constants';
import { LatePart, useLatePart } from '~/hooks';
import { useReplayStore } from '~/state/replay';
import { DRIVER_PANEL_ID, towerRowId } from '../DriverPanel/constants';
import { PanelWaiting } from '../PanelWaiting';

/*
 * Parts of the replay whose code is asked for as it comes on screen, not with the page, so the
 * page's own loading stays as light as without them. They pop in where nothing was: the cards have
 * no event yet, and the panels start closed. A panel opened before its code is here says so.
 */
const EVENT_CARD: LatePart = {
  load: () => import('../EventCard').then(own => own.EventCard),
  loaded: null
};
const DRIVER_PANEL: LatePart = {
  load: () => import('../DriverPanel').then(own => own.DriverPanel),
  loaded: null
};
const FEED_PANEL: LatePart = {
  load: () => import('../FeedPanel').then(own => own.FeedPanel),
  loaded: null
};

export const EventCard = () => {
  const { Part } = useLatePart(EVENT_CARD);
  return Part ? <Part /> : null;
};

export const DriverPanel = () => {
  const { Part, failed, trying, retry } = useLatePart(DRIVER_PANEL);
  const { pinned, name, keyboard, unpin } = useReplayStore(
    useShallow(s => ({
      pinned: s.pinned,
      name: s.timeline.drivers.find(({ number }) => number === s.pinned)?.name,
      keyboard: s.pinnedByKeyboard,
      unpin: s.unpin
    }))
  );

  if (Part) return <Part />;
  return pinned === null ? null : (
    <PanelWaiting
      id={DRIVER_PANEL_ID}
      title={name ?? 'Driver'}
      shown={pinned}
      keyboard={keyboard}
      onClose={unpin}
      openerId={towerRowId(pinned)}
      failed={failed}
      trying={trying}
      onRetry={retry}
    />
  );
};

export const FeedPanel = () => {
  const { Part, failed, trying, retry } = useLatePart(FEED_PANEL);
  const { open, name, keyboard, toggleFeed } = useReplayStore(
    useShallow(s => ({
      open: s.feedOpen,
      name: s.session.feedName,
      keyboard: s.feedByKeyboard,
      toggleFeed: s.toggleFeed
    }))
  );

  if (Part) return <Part />;
  return open ? (
    <PanelWaiting
      id={FEED_PANEL_ID}
      title={name}
      shown="feed"
      keyboard={keyboard}
      onClose={toggleFeed}
      openerId={FEED_BUTTON_ID}
      failed={failed}
      trying={trying}
      onRetry={retry}
    />
  ) : null;
};
