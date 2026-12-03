import { GitHubIcon } from '~/components/ui';

const GITHUB_URL = 'https://github.com/Craig-97';

/* The unofficial-project disclaimer and who built it, on every page */
export const SiteFooter = () => (
  <footer className="border-t border-line">
    <div className="page-container flex flex-col gap-4 py-6 text-sm text-faint md:flex-row md:items-center md:justify-between md:gap-8">
      <p className="text-pretty">
        Unofficial fan project. Not associated with Formula 1. Data from{' '}
        <a
          href="https://openf1.org"
          className="rounded-sm text-muted underline decoration-line-strong underline-offset-4 transition-colors hover:text-text hover:decoration-current">
          OpenF1
        </a>
        .
      </p>
      <div className="flex shrink-0 items-center gap-3">
        <p>
          Designed and built by <span className="font-semibold text-text">Craig</span>
        </p>
        <a
          href={GITHUB_URL}
          target="_blank"
          rel="noreferrer"
          aria-label="Craig on GitHub"
          className="inline-flex size-11 items-center justify-center rounded-full border border-line bg-panel text-text transition-colors hover:border-line-strong">
          <GitHubIcon />
        </a>
      </div>
    </div>
  </footer>
);
