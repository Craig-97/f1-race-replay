import { Metadata } from 'next';
import Link from 'next/link';
import { buttonVariants, Entrance, EntranceItem } from '~/components/ui';
import { ROUTES } from '~/constants';

export const metadata: Metadata = {
  title: 'Page not found'
};

export default function NotFound() {
  return (
    <div className="relative page-container flex flex-1 flex-col justify-center overflow-hidden py-16 sm:py-24">
      {/* Outlined numerals: above the message on phones, behind it on wider screens */}
      <span
        aria-hidden="true"
        className="pointer-events-none -mb-2 font-display text-[9rem] leading-none font-bold text-transparent italic select-none [-webkit-text-stroke:1px_var(--color-line-strong)] sm:absolute sm:top-1/2 sm:right-0 sm:mb-0 sm:-translate-y-1/2 sm:text-[clamp(10rem,32vw,26rem)]">
        404
      </span>
      <Entrance className="relative flex max-w-xl flex-col items-start gap-5">
        <EntranceItem>
          <p className="eyebrow">Page not found</p>
        </EntranceItem>
        <EntranceItem>
          <h1 className="font-display text-5xl leading-[0.95] font-bold uppercase italic sm:text-7xl">
            Off the racing line
          </h1>
        </EntranceItem>
        <EntranceItem>
          <p className="text-lg text-pretty text-muted">
            There&rsquo;s nothing at this address. The race may not be on the calendar, or the link
            may be wrong.
          </p>
        </EntranceItem>
        <EntranceItem className="pt-2">
          <Link href={ROUTES.home} className={buttonVariants({ variant: 'primary', size: 'lg' })}>
            Go to the calendar
          </Link>
        </EntranceItem>
      </Entrance>
    </div>
  );
}
