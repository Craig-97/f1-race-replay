import { ReactNode } from 'react';
import Link from 'next/link';

/* "← All 2026 races": the way up to the page this one belongs to */
export const BackLink = ({ href, children }: { href: string; children: ReactNode }) => (
  <Link
    href={href}
    className="group inline-flex w-fit items-center gap-2 rounded-sm text-sm leading-5 text-muted transition-colors hover:text-text">
    <span
      aria-hidden="true"
      className="transition-transform duration-150 ease-snap group-hover:-translate-x-0.5">
      ←
    </span>
    {children}
  </Link>
);
