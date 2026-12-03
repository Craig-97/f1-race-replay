import { cn } from '~/lib/cn';

const VARIANTS = {
  // The one main action on a screen: "Watch the replay"
  primary: 'border-transparent bg-text text-bg hover:bg-white',
  secondary: 'border-line-strong bg-panel text-text backdrop-blur-md hover:bg-panel-hover',
  ghost: 'border-transparent bg-transparent text-muted hover:bg-panel hover:text-text'
} as const;

// md and lg keep a 44px+ touch target
const SIZES = {
  md: 'h-11 px-5 text-sm',
  lg: 'h-12 px-6 text-base'
} as const;

export type ButtonVariant = keyof typeof VARIANTS;
export type ButtonSize = keyof typeof SIZES;

interface ButtonVariantOptions {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}

/* Button classes, also used to style links as buttons */
export const buttonVariants = ({
  variant = 'secondary',
  size = 'md',
  className
}: ButtonVariantOptions = {}) =>
  cn(
    'inline-flex cursor-pointer items-center justify-center gap-2 rounded-md border font-display leading-none font-semibold tracking-[0.06em] whitespace-nowrap uppercase no-underline select-none',
    'transition-[scale,background-color,border-color,color] duration-150 ease-snap active:scale-[0.97]',
    'disabled:pointer-events-none disabled:opacity-50',
    VARIANTS[variant],
    SIZES[size],
    className
  );
