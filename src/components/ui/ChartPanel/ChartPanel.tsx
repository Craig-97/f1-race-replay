import { ReactNode } from 'react';

/* The panel a results tab's charts sit in */
export const ChartPanel = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-col gap-4 rounded-xl border border-line bg-panel p-4 sm:p-6">
    {children}
  </div>
);
