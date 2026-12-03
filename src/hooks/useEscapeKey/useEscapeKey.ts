import { useEffect, useEffectEvent } from 'react';

/* Calls `onEscape` when Escape is pressed anywhere on the page, while `enabled` */
export const useEscapeKey = (onEscape: () => void, { enabled }: { enabled: boolean }) => {
  const handle = useEffectEvent(onEscape);

  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') handle();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [enabled]);
};
