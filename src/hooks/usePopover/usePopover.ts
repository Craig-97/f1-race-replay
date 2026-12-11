import { RefObject, useEffect, useRef, useState } from 'react';

interface Popover {
  open: boolean;
  toggle: () => void;
  /* On the element holding both the trigger and the popover, so a click on either isn't "outside" */
  ref: RefObject<HTMLDivElement | null>;
}

/*
 * Open and closed state for a popover that closes on a second click of its trigger, a click
 * outside and Escape. Escape is taken before anything else listening on the page (the capture
 * phase), so it closes the popover and nothing under it.
 */
export const usePopover = (): Popover => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !ref.current?.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown, { capture: true });
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown, { capture: true });
    };
  }, [open]);

  return { open, toggle: () => setOpen(current => !current), ref };
};
