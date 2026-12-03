'use client';

import { useReplayStore } from '~/state/replay';
import { PlayOverlay } from '../PlayOverlay';
import { SoundToggle } from '../SoundToggle';
import { StartLights } from '../StartLights';
import { TrackMap } from '../TrackMap';

/*
 * What fills the map panel once the replay has loaded: the track map, the note on a race with
 * limited tracking data, and the large Play button
 */
export const ReplayMap = ({ raceName }: { raceName: string }) => {
  const approximate = useReplayStore(s => s.timeline.positionQuality === 'approximate');

  return (
    <>
      <TrackMap raceName={raceName} />
      {approximate ? (
        <p className="absolute bottom-3 left-3 max-w-[calc(100%-1.5rem)] rounded-md bg-bg/80 px-3 py-2 text-sm text-pretty text-muted">
          Approximate positions: this race&rsquo;s tracking data is limited.
        </p>
      ) : null}
      <StartLights />
      <PlayOverlay />
      <SoundToggle />
    </>
  );
};
