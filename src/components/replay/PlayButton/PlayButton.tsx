'use client';

import { useShallow } from 'zustand/react/shallow';
import { Button, PlayIcon } from '~/components/ui';
import { useReplayStore } from '~/state/replay';

/* Play / Pause, or "Replay from start" at the end. Stage 13 replaces it with the full controls. */
export const PlayButton = () => {
  const { playing, ended, toggle } = useReplayStore(
    useShallow(s => ({ playing: s.playing, ended: s.ended, toggle: s.toggle }))
  );
  const label = ended ? 'Replay from start' : 'Play';

  return (
    <div className="flex items-center gap-3 p-3">
      <Button variant="primary" onClick={toggle} className="min-w-28">
        {playing ? null : <PlayIcon />}
        {playing ? 'Pause' : label}
      </Button>
    </div>
  );
};
