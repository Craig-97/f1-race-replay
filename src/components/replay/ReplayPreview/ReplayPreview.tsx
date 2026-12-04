'use client';

import { decodeTimeline, ReplayTimeline } from '~/lib/replay';
import { ReplayStoreProvider } from '~/state/replay';
import { PreviewStage } from '../PreviewStage';

interface ReplayPreviewProps {
  /* The opening lap, from `getOpeningLap` */
  excerpt: ReplayTimeline;
  raceName: string;
  year: number;
}

/*
 * The landing page's looping preview of a race's opening lap. The server renders it on the grid;
 * it plays once it's in the browser and on screen. Another race starts with a fresh store.
 */
export const ReplayPreview = ({ excerpt, raceName, year }: ReplayPreviewProps) => (
  <ReplayStoreProvider key={excerpt.sessionKey} timeline={decodeTimeline(excerpt)}>
    <PreviewStage raceName={raceName} year={year} />
  </ReplayStoreProvider>
);
