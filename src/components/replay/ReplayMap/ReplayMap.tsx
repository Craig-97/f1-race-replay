'use client';

import { useReplayStore } from '~/state/replay';
import { ApproximateNote } from '../ApproximateNote';
import { FeedButton } from '../FeedButton';
import { PlayOverlay } from '../PlayOverlay';
import { RainOverlay } from '../RainOverlay';
import { EventCard } from '../ReplayExtras';
import { SoundToggle } from '../SoundToggle';
import { StartLights } from '../StartLights';
import { TrackMap } from '../TrackMap';
import { WeatherChip } from '../WeatherChip';

/*
 * What fills the map panel once the replay has loaded: the track map, the rain, the weather chip
 * (desktop), the note on a race with limited tracking data, the large Play button, the
 * event card and the race feed's button
 */
export const ReplayMap = ({ raceName }: { raceName: string }) => {
  const approximate = useReplayStore(s => s.timeline.positionQuality === 'approximate');

  return (
    <>
      <TrackMap raceName={raceName} />
      <RainOverlay />
      {/*
       * Desktop: the weather over the map's top-left corner (weather is about the track), above
       * the rain and below the start lights, which only cross it for a few seconds at the
       * start. Phones show it in the status bar above the map.
       */}
      <div className="pointer-events-none absolute top-3 left-3 max-lg:hidden sm:top-5 sm:left-5">
        <WeatherChip className="bg-black/70 backdrop-blur-sm" />
      </div>
      <StartLights />
      <PlayOverlay />
      {/* Over the bottom of the map: what just happened, and the race feed's button */}
      <div className="pointer-events-none absolute inset-x-2 bottom-2 flex items-end justify-between gap-3 sm:inset-x-3 sm:bottom-3">
        <div className="flex min-w-0 flex-col items-start gap-2 *:pointer-events-auto">
          <EventCard />
          {approximate ? <ApproximateNote /> : null}
        </div>
        <FeedButton />
      </div>
      <SoundToggle />
    </>
  );
};
