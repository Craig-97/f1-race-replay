'use client';

import { ReactNode } from 'react';
import { m } from 'motion/react';
import { DRIVER_PANEL_FADE, DRIVER_PANEL_SPRING } from '~/constants';
import { useEscapeKey, usePanelArrival } from '~/hooks';

interface ReplayPanelProps {
  id: string;
  /* The heading in the panel's content that names it */
  headingId: string;
  /* What the panel is showing: another value is another arrival */
  shown: string | number;
  /* It was opened from the keyboard, so it takes focus */
  keyboard: boolean;
  onClose: () => void;
  /* The id of the control that opened it, which gets focus back */
  openerId: string;
  children: ReactNode;
}

/*
 * A panel between the map and the controls: the driver panel or the race feed. Close or Escape
 * closes it. Closed from the keyboard inside the panel, focus goes back to what opened it; closed
 * by a click, focus is let go so Space plays. A fixed height (the map gives up the space), so only
 * its body scrolls.
 */
export const ReplayPanel = ({
  id,
  headingId,
  shown,
  keyboard,
  onClose,
  openerId,
  children
}: ReplayPanelProps) => {
  const { panelRef, closeRef } = usePanelArrival({ shown, keyboard });

  // From the keyboard, focus in the panel goes back to its opener. A click lets go of it instead,
  // so Space plays and pauses rather than pressing the opener
  const close = ({ keyboard }: { keyboard: boolean }) => {
    const inPanel = panelRef.current?.contains(document.activeElement) ?? false;
    onClose();
    if (!inPanel) return;
    if (keyboard) document.getElementById(openerId)?.focus();
    else if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  };
  useEscapeKey(() => close({ keyboard: true }), { enabled: true });

  return (
    <m.section
      ref={panelRef}
      id={id}
      aria-labelledby={headingId}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={DRIVER_PANEL_FADE}
      // Phones: scrolled to with a little room above it
      className="@container relative h-70 shrink-0 scroll-mt-4 overflow-hidden rounded-xl panel lg:h-[clamp(200px,32dvh,300px)]">
      {/* First, so Tab goes on from it into the panel. Above the content, including the lap table's
          sticky header (z-1), so nothing can paint over it */}
      <button
        ref={closeRef}
        type="button"
        aria-label="Close"
        // A click with no pointer behind it (detail 0) came from Enter or Space
        onClick={event => close({ keyboard: event.detail === 0 })}
        className="absolute top-1 right-1 z-2 inline-flex size-11 cursor-pointer items-center justify-center rounded-lg text-xl leading-none text-muted transition-colors duration-150 ease-snap hover:text-text focus-visible:focus-ring-inset">
        <span aria-hidden="true">×</span>
      </button>
      <m.div
        initial={{ y: 8 }}
        animate={{ y: 0 }}
        transition={DRIVER_PANEL_SPRING}
        className="h-full">
        {children}
      </m.div>
    </m.section>
  );
};
