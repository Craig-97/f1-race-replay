'use client';

import { ErrorMessage } from '~/components/layout';

/*
 * The race itself failed to load (the hero's data). A failed result only replaces the podium or
 * a tab's content (ResultsErrorBoundary), so the hero stays.
 */
export default function RaceError({ retry }: { error: unknown; retry: () => void }) {
  return <ErrorMessage subject="this race" onRetry={retry} />;
}
