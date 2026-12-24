import { StatusLabelOptions, statusLabel } from './statusLabel';

/* A race card's state before it has a winner to show */
export const RaceStatusBadge = (options: StatusLabelOptions) => (
  <span className="inline-flex h-7 items-center rounded-full border border-line-strong px-3 font-display text-xs font-semibold tracking-[0.12em] text-muted uppercase">
    {statusLabel(options)}
  </span>
);
