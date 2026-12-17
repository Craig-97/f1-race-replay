'use client';

import { useId } from 'react';
import { m } from 'motion/react';
import { LayoutMotion } from '~/components/providers';
import { INDICATOR_SPRING, INSTANT } from '~/constants';
import { useHiddenCount } from '~/hooks';
import { cn } from '~/lib/cn';

export interface SegmentedOption<T extends string = string> {
  value: T;
  label: string;
}

// Named by a label of its own, or by a heading or label already on the page
type Labelled = { 'aria-label': string } | { 'aria-labelledby': string };

type SegmentedControlProps<T extends string> = Labelled & {
  value: T;
  onValueChange: (value: T) => void;
  options: SegmentedOption<T>[];
  // md is 46px tall; sm is 32px, for a control that sits in a crowded panel
  size?: 'md' | 'sm';
  // Stretch to fill the width, with equal segments
  fullWidth?: boolean;
  // Put the pill on a changed value without sliding: for a change nobody should see happen
  instant?: boolean;
  className?: string;
};

/*
 * Pick one of a few options: native radios, so arrow keys move the choice and Tab leaves the
 * group. The selected pill slides between options.
 *
 * The pill is one element moved between the options' grid cells, not a shared `layoutId` one per
 * option: Motion measures the page as a `layoutId` element unmounts, which happens while Next.js
 * is swapping a hidden page for another, and the browser would then lose the scroll position.
 */
export const SegmentedControl = <T extends string>({
  value,
  onValueChange,
  options,
  size = 'md',
  fullWidth = false,
  instant = false,
  className,
  ...aria
}: SegmentedControlProps<T>) => {
  const id = useId();
  const hiddenCount = useHiddenCount();
  const selected = options.findIndex(option => option.value === value);

  return (
    <LayoutMotion>
      <div
        role="radiogroup"
        {...aria}
        className={cn(
          'grid-flow-col gap-0.5 rounded-lg border border-line bg-panel',
          size === 'sm' ? 'p-0.5' : 'p-1',
          // Full-width segments are equal
          fullWidth ? 'grid auto-cols-[1fr]' : 'inline-grid w-fit',
          className
        )}>
        {/* Before the options, so it's painted behind their text */}
        {selected >= 0 ? (
          <m.span
            // Fresh after the page was hidden, in case that cut off a slide
            key={hiddenCount}
            layout
            layoutDependency={value}
            transition={instant ? INSTANT : INDICATOR_SPRING}
            aria-hidden="true"
            style={{ gridColumn: selected + 1 }}
            className="row-start-1 rounded-md bg-text"
          />
        ) : null}
        {options.map((option, index) => {
          const checked = option.value === value;
          return (
            <label
              key={option.value}
              style={{ gridColumn: index + 1 }}
              className={cn(
                'relative row-start-1 inline-flex cursor-pointer items-center justify-center rounded-md font-display leading-none font-semibold tracking-[0.06em] whitespace-nowrap uppercase select-none has-focus-visible:focus-ring',
                'transition-colors duration-150 ease-snap',
                // 26px segments make the small control 32px tall (WCAG 2.2 asks 24px of a target)
                size === 'sm' ? 'h-6.5 min-w-6 text-xs' : 'h-9 text-sm',
                checked ? 'text-bg' : 'text-muted hover:text-text',
                // Full-width segments stretch, so they can start narrower and fit small screens
                fullWidth ? 'px-2' : 'px-3.5'
              )}>
              <input
                type="radio"
                name={id}
                value={option.value}
                checked={checked}
                onChange={() => onValueChange(option.value)}
                className="sr-only"
              />
              <span className="relative">{option.label}</span>
            </label>
          );
        })}
      </div>
    </LayoutMotion>
  );
};
