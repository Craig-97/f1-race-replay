import { ReplayState, SEEK_STEP } from '~/state/replay';

type ScrubAction = (state: ReplayState) => void;

/*
 * What a key does on the scrubber, replacing the range input's own steps: ← / → (and ↓ / ↑)
 * 10 s like the page shortcuts, with Shift or Page Up / Down a lap, Home / End the two ends
 */
export const scrubKey = ({ key, shiftKey }: { key: string; shiftKey: boolean }) => {
  const actions: Record<string, ScrubAction> = {
    ArrowLeft: shiftKey ? s => s.seekLap(-1) : s => s.seekBy(-SEEK_STEP),
    ArrowDown: shiftKey ? s => s.seekLap(-1) : s => s.seekBy(-SEEK_STEP),
    ArrowRight: shiftKey ? s => s.seekLap(1) : s => s.seekBy(SEEK_STEP),
    ArrowUp: shiftKey ? s => s.seekLap(1) : s => s.seekBy(SEEK_STEP),
    PageDown: s => s.seekLap(-1),
    PageUp: s => s.seekLap(1),
    Home: s => s.seek(0),
    End: s => s.seek(s.timeline.duration)
  };
  return actions[key];
};
