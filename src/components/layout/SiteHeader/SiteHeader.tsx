import Link from 'next/link';
import { ROUTES } from '~/constants';

/* Skip link, then the wordmark home. Text only: no official F1 marks. */
export const SiteHeader = () => (
  <header className="border-b border-line">
    <a
      href="#main"
      className="sr-only rounded-md bg-text px-4 py-3 font-semibold text-bg focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50">
      Skip to content
    </a>
    <div className="page-container flex h-16 items-center">
      <Link
        href={ROUTES.home}
        className="group inline-flex items-center gap-3 rounded-sm font-display text-xl leading-none font-bold tracking-[0.04em] uppercase italic">
        {/* Three speed bars, brightest at the front */}
        <span aria-hidden="true" className="flex -skew-x-20 gap-[3px]">
          <span className="h-4 w-1 bg-text/25" />
          <span className="h-4 w-1 bg-text/55" />
          <span className="h-4 w-1.5 bg-text" />
        </span>
        <span>
          Race <span className="text-muted transition-colors group-hover:text-text">Replay</span>
        </span>
      </Link>
    </div>
  </header>
);
