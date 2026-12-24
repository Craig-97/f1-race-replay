import { ReactNode } from 'react';

/* One figure of a driver's season: "Wins 10". Goes in a `dl` */
export const StatTile = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex flex-col gap-2 rounded-xl border border-line bg-panel p-4">
    <dt className="eyebrow text-faint">{label}</dt>
    <dd className="font-display text-3xl leading-none font-bold italic">{children}</dd>
  </div>
);
