import { cn } from '~/lib/cn';

interface SkeletonProps {
  // Size it with width and height classes, matching the content it stands in for
  className?: string;
  shape?: 'rect' | 'pill';
}

/*
 * A placeholder block with a slow shimmer, shown while content streams in. Decorative.
 * The shimmer stops inside a `data-still` ancestor, when nothing is on its way.
 */
export const Skeleton = ({ className, shape = 'rect' }: SkeletonProps) => (
  <span
    aria-hidden="true"
    className={cn(
      'relative block shrink-0 overflow-hidden bg-white/6',
      "after:absolute after:inset-0 after:animate-shimmer after:bg-linear-to-r after:from-transparent after:via-white/7 after:to-transparent after:content-[''] in-data-still:after:hidden motion-reduce:after:hidden",
      shape === 'pill' ? 'rounded-full' : 'rounded-md',
      className
    )}
  />
);
