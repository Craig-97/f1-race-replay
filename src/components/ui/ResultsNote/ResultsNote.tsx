import { ReactNode } from 'react';

/* In place of a results table OpenF1 has nothing for yet */
export const ResultsNote = ({ children }: { children: ReactNode }) => (
  <p className="rounded-xl panel p-5 text-pretty text-muted sm:p-6">{children}</p>
);
