import { ReactNode } from 'react';
import Link from 'next/link';
import { ROUTES } from '~/constants';
import { cn } from '~/lib/cn';

interface DriverLinkProps {
  year: number;
  code: string;
  className?: string;
  children: ReactNode;
}

/* A driver's name in a table, linking to their season */
export const DriverLink = ({ year, code, className, children }: DriverLinkProps) => (
  <Link
    href={ROUTES.driver(year, code)}
    className={cn('rounded-sm decoration-faint underline-offset-4 hover:underline', className)}>
    {children}
  </Link>
);
