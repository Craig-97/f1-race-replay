import { useState } from 'react';

export interface PositionFlash {
  kind: 'gain' | 'loss';
  /* Changes with every flash, as a key to replay its animation */
  id: number;
}

/*
 * A brief flash when a tower row's position changes: `gain` moving up, `loss` moving down.
 * While `enabled` is false (a long seek, reduced motion, a retired car) changes don't flash.
 */
export const usePositionFlash = (position: number, { enabled }: { enabled: boolean }) => {
  const [previous, setPrevious] = useState(position);
  const [flash, setFlash] = useState<PositionFlash | null>(null);

  // Adjusting state while rendering, when the position prop changes
  if (previous !== position) {
    setPrevious(position);
    setFlash(
      enabled ? { kind: position < previous ? 'gain' : 'loss', id: (flash?.id ?? 0) + 1 } : null
    );
  }

  return flash;
};
