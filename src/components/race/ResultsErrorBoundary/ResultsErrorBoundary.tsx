'use client';

import { catchError, ErrorInfo } from 'next/error';
import { Button } from '~/components/ui';
import { SECTION_HEADING } from '../constants';

const ResultsError = (_props: object, { retry }: ErrorInfo) => (
  <section aria-labelledby="results-error" className="flex flex-col gap-5">
    <h2 id="results-error" className={SECTION_HEADING}>
      Results
    </h2>
    <div
      role="alert"
      className="flex flex-col items-start gap-4 rounded-xl panel p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
      <p className="text-pretty text-muted">Couldn&rsquo;t load the results. OpenF1 may be busy.</p>
      <Button onClick={() => retry()}>Try again</Button>
    </div>
  </section>
);

/*
 * Wraps the podium and classification: if the result fails to load (OpenF1 down after retries),
 * only they give way to a message with "Try again", and the race hero stays.
 */
export const ResultsErrorBoundary = catchError(ResultsError);
