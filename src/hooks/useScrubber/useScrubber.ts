import { PointerEvent, useEffect, useEffectEvent, useRef, useState } from 'react';
import { dragTo, ScrubDrag, scrubRate } from '~/lib/replay';
import { useReplayStoreApi } from '~/state/replay';

/* Half the drawn playhead: the bar starts and ends this far inside the slider */
const INSET = 3;
/* Half the bar's height */
const BAR_HALF = 6;
/* Taking hold this near the playhead (pixels) moves nothing until the pointer does */
const HOLD = 6;

const RELEASES = ['pointerup', 'pointercancel', 'contextmenu', 'blur'] as const;

/* The moment the pointer is at, and where on the bar */
export interface ScrubPoint {
  time: number;
  position: number;
  /* The bar's length in pixels */
  width: number;
  /* Dragging, slowed down by the pointer's distance from the bar */
  fine: boolean;
}

const barOf = (slider: Element) => {
  const { left, top, width, height } = slider.getBoundingClientRect();
  return { left: left + INSET, middle: top + height / 2, width: width - 2 * INSET };
};

/*
 * The pointer on the scrubber. Dragging moves the replay itself rather than through the range
 * input's own dragging, so that it can slow down as the pointer moves away from the bar
 * (`scrubRate`). `point` is what a preview should tell about: under a mouse resting on the bar, or
 * where a drag with any pointer has got to; null for neither.
 *
 * The clock waits while the pointer holds the slider. A release the page never hears about (a
 * context menu or another window taking the pointer) must still let go.
 */
export const useScrubber = () => {
  const store = useReplayStoreApi();
  const [point, setPoint] = useState<ScrubPoint | null>(null);
  const dragging = useRef(false);
  const letGo = useRef<(() => void) | null>(null);
  /* Just let go: the slider's own drag ends after ours, and may still report where the pointer was */
  const settling = useRef(false);

  const { duration } = store.getState().timeline;

  const onPointerDown = (event: PointerEvent<HTMLInputElement>) => {
    // Ctrl + click opens the context menu on macOS
    if (event.button !== 0 || event.ctrlKey || dragging.current) return;
    const slider = event.currentTarget;
    const { pointerId, pointerType } = event;
    const { clock, grab, release, seek } = store.getState();
    const { left, middle, width } = barOf(slider);
    dragging.current = true;
    grab();

    const show = (
      position: number,
      { fine = false, time = (position / width) * duration } = {}
    ) => {
      setPoint({ time, position, width, fine });
      return time;
    };

    const pointer = event.clientX - left;
    const playhead = (clock.get() / duration) * width;
    const held = Math.abs(pointer - playhead) <= HOLD;
    let drag: ScrubDrag = {
      pointer,
      position: held ? playhead : Math.min(Math.max(pointer, 0), width)
    };
    // No width where nothing is laid out
    if (width > 0) {
      // Held, exactly the replay's own moment: rounding could put it past the furthest reached
      const time = show(drag.position, held ? { time: clock.get() } : {});
      if (!held) seek(time);
    }

    const move = (next: globalThis.PointerEvent) => {
      if (next.pointerId !== pointerId || width <= 0) return;
      const rate = scrubRate(Math.abs(next.clientY - middle) - BAR_HALF);
      const { position } = drag;
      drag = dragTo(drag, { pointer: next.clientX - left, rate, width });
      const fine = rate < 1;
      // Only up or down: the same moment, not one worked out afresh, as when it was taken hold of
      if (drag.position === position) setPoint(now => now && { ...now, fine });
      else seek(show(drag.position, { fine }));
    };
    const stop = () => {
      dragging.current = false;
      settling.current = true;
      setTimeout(() => {
        settling.current = false;
      });
      letGo.current = null;
      window.removeEventListener('pointermove', move);
      for (const type of RELEASES) window.removeEventListener(type, end);
    };
    const end = (released: Event) => {
      if (released.type === 'contextmenu') {
        // A finger held still sends one too, and goes on dragging
        if (pointerType === 'touch') return;
      } else if ('pointerId' in released && released.pointerId !== pointerId) return;
      stop();
      release();
      // A mouse still on the bar goes on previewing
      const hovering = released.type === 'pointerup' && pointerType === 'mouse';
      if (hovering && slider.matches(':hover')) setPoint(now => now && { ...now, fine: false });
      else setPoint(null);
    };
    letGo.current = stop;
    window.addEventListener('pointermove', move);
    for (const type of RELEASES) window.addEventListener(type, end);
  };

  const onPointerMove = (event: PointerEvent<HTMLInputElement>) => {
    if (dragging.current || event.pointerType === 'touch') return;
    const { left, width } = barOf(event.currentTarget);
    if (width <= 0) return;
    const position = Math.min(Math.max(event.clientX - left, 0), width);
    setPoint({ time: (position / width) * duration, position, width, fine: false });
  };

  const onPointerLeave = () => {
    if (!dragging.current) setPoint(null);
  };

  /* The slider's own changes (assistive tech); while dragging they are the drag's, done already */
  const onChange = (time: number) => {
    if (!dragging.current && !settling.current) store.getState().seek(time);
  };

  // Hiding the page takes the pointer's events with it
  const leave = useEffectEvent(() => {
    letGo.current?.();
    setPoint(null);
  });
  useEffect(() => () => leave(), []);

  return { point, onChange, pointerHandlers: { onPointerDown, onPointerMove, onPointerLeave } };
};
