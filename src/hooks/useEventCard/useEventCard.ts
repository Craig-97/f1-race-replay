import { useEffect, useState } from 'react';
import { getPopUpCardsSnapshot, subscribePopUpCards } from '~/lib/preferences';
import { FeedEvent } from '~/lib/replay';
import { useReplayStore, useReplayStoreApi } from '~/state/replay';

/* How long a card stays (ms) while the replay plays */
const STAYS = 5000;
/*
 * A card gives way to a lesser one only after this long (ms), so fast playback stays readable, and
 * never while its clip plays
 */
const HOLDS = 1500;

/* Which events matter more: the last laps (shown once a race), a flag or penalty, a retirement, radio, then a pass */
const weight = ({ kind, tone, landmark }: FeedEvent) => {
  if (landmark) return 4;
  if (kind === 'control') return 3;
  if (tone === 'red') return 2;
  return kind === 'radio' ? 1 : 0;
};

/*
 * The event whose card shows over the map: the latest one worth a card that the replay played
 * through, for about 5 s (longer while its clip plays, and for as long as the replay is paused).
 * A seek clears it, and never shows what it skipped. `comingUp` is the key moment just jumped to,
 * until the replay reaches it.
 *
 * While the race feed is open there is neither: it says the same and the map needs the room. The
 * "Pop-up cards" setting turns the events' cards off, but not `comingUp`, which nothing else says.
 */
export const useEventCard = () => {
  const store = useReplayStoreApi();
  const [card, setCard] = useState<FeedEvent | null>(null);
  const playing = useReplayStore(s => s.playing);
  const clipPlaying = useReplayStore(s => card !== null && s.radio === card.id);
  // The tower's refresh runs this again at least once a second while playing
  const comingUp = useReplayStore(s =>
    !s.feedOpen && s.comingUp && s.clock.get() < s.comingUp.time ? s.comingUp : null
  );

  useEffect(() => {
    const { clock, feed } = store.getState();
    const cards = feed.filter(event => event.card);
    let previous = clock.get();
    let { seekId } = store.getState();
    let shown: { event: FeedEvent; at: number } | null = null;

    const clear = () => {
      shown = null;
      setCard(null);
    };
    const hidden = () => store.getState().feedOpen || getPopUpCardsSnapshot() === 'off';
    const clearHidden = () => {
      if (shown && hidden()) clear();
    };

    const stopClock = clock.on('change', time => {
      const from = previous;
      const { seekId: latest } = store.getState();
      const sought = latest !== seekId;
      previous = time;
      seekId = latest;
      if (sought) {
        clear();
        return;
      }
      if (hidden()) return;
      const passed = cards.filter(event => event.time > from && event.time <= time);
      if (passed.length === 0) return;
      const event = passed.reduce((best, next) => (weight(next) >= weight(best) ? next : best));
      const now = performance.now();
      // Its card has the clip's Stop button
      const clipPlaying = shown !== null && store.getState().radio === shown.event.id;
      const held = shown !== null && (clipPlaying || now - shown.at < HOLDS);
      if (shown && held && weight(event) <= weight(shown.event)) return;
      shown = { event, at: now };
      setCard(event);
    });
    const stopStore = store.subscribe(clearHidden);
    const stopSetting = subscribePopUpCards(clearHidden);
    return () => {
      stopClock();
      stopStore();
      stopSetting();
      // The page was hidden: no card waits for it to come back
      setCard(null);
    };
  }, [store]);

  useEffect(() => {
    if (!card || !playing || clipPlaying) return;
    const timer = setTimeout(() => setCard(null), STAYS);
    return () => clearTimeout(timer);
  }, [card, playing, clipPlaying]);

  return { card, comingUp };
};
