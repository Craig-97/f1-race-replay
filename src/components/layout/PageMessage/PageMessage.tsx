import { ReactNode } from 'react';
import { Entrance, EntranceItem } from '~/components/ui';

interface PageMessageProps {
  // Outlined letters behind the message: "404"
  mark: string;
  eyebrow: string;
  title: string;
  children: ReactNode;
  // The way on: a link back, or "Try again"
  action: ReactNode;
}

/* A whole-page message in place of the content: not found, or an error */
export const PageMessage = ({ mark, eyebrow, title, children, action }: PageMessageProps) => (
  <div className="relative page-container flex flex-1 flex-col justify-center overflow-hidden py-16 sm:py-24">
    {/* Outlined letters: above the message on phones, behind it on wider screens. The padding
        keeps the italic overhang of the last letter inside the page. */}
    <span
      aria-hidden="true"
      className="pointer-events-none -mb-2 pr-[0.1em] font-display text-[9rem] leading-none font-bold text-transparent italic select-none [-webkit-text-stroke:1px_var(--color-line-strong)] sm:absolute sm:top-1/2 sm:right-0 sm:mb-0 sm:-translate-y-1/2 sm:text-[clamp(10rem,32vw,26rem)]">
      {mark}
    </span>
    <Entrance className="relative flex max-w-xl flex-col items-start gap-5">
      <EntranceItem>
        <p className="eyebrow">{eyebrow}</p>
      </EntranceItem>
      <EntranceItem>
        <h1 className="font-display text-5xl leading-[0.95] font-bold uppercase italic sm:text-7xl">
          {title}
        </h1>
      </EntranceItem>
      <EntranceItem>
        <p className="text-lg text-pretty text-muted">{children}</p>
      </EntranceItem>
      <EntranceItem className="flex flex-wrap gap-3 pt-2">{action}</EntranceItem>
    </Entrance>
  </div>
);
