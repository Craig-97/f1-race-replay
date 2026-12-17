'use client';

import { useReplayStore } from '~/state/replay';
import { ApproximateNote } from '../ApproximateNote';
import { PlayOverlay } from '../PlayOverlay';
import { RainOverlay } from '../RainOverlay';
import { SoundToggle } from '../SoundToggle';
import { StartLights } from '../StartLights';
import { TrackMap } from '../TrackMap';
import { WeatherChip } from '../WeatherChip';

/*
 * What fills the map panel once the replay has loaded: the track map, the rain, the weather chip
 * (desktop), the note on a race with limited tracking data, and the large Play button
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
      {approximate ? (
        <ApproximateNote className="absolute bottom-3 left-3 max-w-[calc(100%-1.5rem)]" />
      ) : null}
      <StartLights />
      <PlayOverlay />
      <SoundToggle />
    </>
  );
};
