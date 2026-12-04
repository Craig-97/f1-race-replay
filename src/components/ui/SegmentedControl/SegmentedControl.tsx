'use client';

import { useId } from 'react';
import { motion } from 'motion/react';
import { INDICATOR_SPRING, INSTANT } from '~/constants';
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
  // Stretch to fill the width, with equal segments
  fullWidth?: boolean;
  // Put the pill on a changed value without sliding: for a change nobody should see happen
  instant?: boolean;
  className?: string;
};

/*
 * Pick one of a few options: native radios, so arrow keys move the choice and Tab leaves the
 * group. The selected pill slides between options.
 */
export const SegmentedControl = <T extends string>({
  value,
  onValueChange,
  options,
  fullWidth = false,
  instant = false,
  className,
  ...aria
}: SegmentedControlProps<T>) => {
  const id = useId();

  return (
    <div
      role="radiogroup"
      {...aria}
      className={cn(
        'gap-0.5 rounded-lg border border-line bg-panel p-1',
        fullWidth ? 'flex' : 'inline-flex w-fit',
        className
      )}>
      {options.map(option => {
        const checked = option.value === value;
        return (
          <label
            key={option.value}
            className={cn(
              'relative inline-flex h-9 cursor-pointer items-center justify-center rounded-md font-display text-sm leading-none font-semibold tracking-[0.06em] whitespace-nowrap uppercase select-none has-focus-visible:focus-ring',
              'transition-colors duration-150 ease-snap',
              checked ? 'text-bg' : 'text-muted hover:text-text',
              // Full-width segments stretch, so they can start narrower and fit small screens
              fullWidth ? 'flex-1 px-2' : 'px-3.5'
            )}>
            <input
              type="radio"
              name={id}
              value={option.value}
              checked={checked}
              onChange={() => onValueChange(option.value)}
              className="sr-only"
            />
            {checked ? (
              <motion.span
                layoutId={`${id}-pill`}
                transition={instant ? INSTANT : INDICATOR_SPRING}
                aria-hidden="true"
                className="absolute inset-0 rounded-md bg-text"
              />
            ) : null}
            <span className="relative">{option.label}</span>
          </label>
        );
      })}
    </div>
  );
};
