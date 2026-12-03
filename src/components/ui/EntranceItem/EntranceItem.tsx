import { ReactNode } from 'react';
import { cn } from '~/lib/cn';

interface EntranceItemProps {
  children: ReactNode;
  className?: string;
}

/* One step of an Entrance; its place among the Entrance's children sets its delay */
export const EntranceItem = ({ children, className }: EntranceItemProps) => (
  <div className={cn('entrance-item', className)}>{children}</div>
);
