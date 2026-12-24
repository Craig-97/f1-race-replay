'use client';

import { useId } from 'react';
import { m } from 'motion/react';
import { useHiddenCount, usePopover } from '~/hooks';
import { ShortcutList } from '../ShortcutList';

/*
 * The "Keyboard shortcuts" button at the end of the page header (desktop), its list opening
 * under it over the map. Closes on a second click, a click outside or Escape (which is taken
 * before the driver panel's own Escape). Fresh and closed after the page was hidden.
 */
export const KeyboardShortcuts = ({ qualifying }: { qualifying?: boolean }) => {
  const hiddenCount = useHiddenCount();

  return <ShortcutsPopover key={hiddenCount} qualifying={qualifying} />;
};

const ShortcutsPopover = ({ qualifying }: { qualifying?: boolean }) => {
  const { open, toggle, ref } = usePopover();
  const listId = useId();

  return (
    <div ref={ref} className="relative text-sm">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={toggle}
        className="group inline-flex h-8 cursor-pointer items-center gap-2 rounded-sm text-muted transition-colors hover:text-text">
        <span
          aria-hidden="true"
          className="inline-block transition-transform duration-150 ease-snap group-aria-expanded:rotate-90">
          ›
        </span>
        Keyboard shortcuts
      </button>
      {open ? (
        <m.div
          id={listId}
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.15, ease: 'easeOut' }}
          className="absolute top-full right-0 z-20 mt-2 w-max max-w-[calc(100vw-3rem)] rounded-xl border border-line bg-row p-4">
          <ShortcutList className="flex-col" qualifying={qualifying} />
        </m.div>
      ) : null}
    </div>
  );
};
