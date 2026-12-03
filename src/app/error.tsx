'use client';

import { ErrorMessage } from '~/components/layout';

/* Any page that fails to render, most likely because OpenF1 didn't answer */
export default function RootError({ retry }: { error: unknown; retry: () => void }) {
  return <ErrorMessage subject="this page" onRetry={retry} />;
}
