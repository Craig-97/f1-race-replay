import { ReactNode } from 'react';

/*
 * A results tab's content, each tab page's outermost element. After a switch made further down
 * the page, Next.js scrolls to it, and the scroll margin (the stuck tab bar's height) keeps its
 * content clear of the bar. An unfinished race has no tabs, and leaves it empty.
 */
export const RaceTabPanel = ({ children }: { children: ReactNode }) => (
  <div className="scroll-mt-9.25 pt-8 empty:hidden sm:scroll-mt-10.25 sm:pt-10">{children}</div>
);
