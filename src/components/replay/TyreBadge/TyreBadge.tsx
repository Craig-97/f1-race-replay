import { cn } from '~/lib/cn';
import { TyreCompound } from '~/lib/replay';

const TYRES: Record<TyreCompound, { letter: string; name: string; className: string }> = {
  soft: { letter: 'S', name: 'Soft', className: 'border-tyre-soft text-tyre-soft' },
  medium: { letter: 'M', name: 'Medium', className: 'border-tyre-medium text-tyre-medium' },
  hard: { letter: 'H', name: 'Hard', className: 'border-tyre-hard text-tyre-hard' },
  intermediate: {
    letter: 'I',
    name: 'Intermediate',
    className: 'border-tyre-inter text-tyre-inter'
  },
  wet: { letter: 'W', name: 'Wet', className: 'border-tyre-wet text-tyre-wet' },
  unknown: { letter: '?', name: 'Unknown', className: 'border-line-strong text-faint' }
};

/* The tyre compound's letter in a ring of its colour, named for screen readers */
export const TyreBadge = ({ compound }: { compound: TyreCompound }) => {
  const { letter, name, className } = TYRES[compound];
  return (
    <span
      className={cn(
        'inline-flex size-6 shrink-0 items-center justify-center rounded-full border-2 font-display text-xs leading-none font-bold',
        className
      )}>
      <span aria-hidden="true">{letter}</span>
      <span className="sr-only">{name} tyres</span>
    </span>
  );
};
