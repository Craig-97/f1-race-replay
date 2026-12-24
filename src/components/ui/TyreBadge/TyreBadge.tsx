import { COMPOUND_LETTER, COMPOUND_NAME } from '~/constants';
import { cn } from '~/lib/cn';
import { TyreCompound } from '~/lib/replay';

const RING: Record<TyreCompound, string> = {
  soft: 'border-tyre-soft text-tyre-soft',
  medium: 'border-tyre-medium text-tyre-medium',
  hard: 'border-tyre-hard text-tyre-hard',
  intermediate: 'border-tyre-inter text-tyre-inter',
  wet: 'border-tyre-wet text-tyre-wet',
  unknown: 'border-line-strong text-faint'
};

/* The tyre compound's letter in a ring of its colour, named for screen readers */
export const TyreBadge = ({ compound }: { compound: TyreCompound }) => (
  <span
    className={cn(
      'inline-flex size-6 shrink-0 items-center justify-center rounded-full border-2 font-display text-xs leading-none font-bold',
      RING[compound]
    )}>
    <span aria-hidden="true">{COMPOUND_LETTER[compound]}</span>
    <span className="sr-only">{COMPOUND_NAME[compound]} tyres</span>
  </span>
);
