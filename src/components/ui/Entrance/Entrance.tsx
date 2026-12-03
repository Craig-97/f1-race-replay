import { ReactNode } from 'react';
import { cn } from '~/lib/cn';

interface EntranceProps {
  children: ReactNode;
  className?: string;
}

/*
 * A page entrance: its EntranceItem children fade and rise in turn at first paint. CSS only
 * (the `entrance` utility), so it runs from the server HTML without waiting for hydration.
 */
export const Entrance = ({ children, className }: EntranceProps) => (
  <div className={cn('entrance', className)}>{children}</div>
);
