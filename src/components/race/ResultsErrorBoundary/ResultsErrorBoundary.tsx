'use client';

import { useId } from 'react';
import { catchError, ErrorInfo } from 'next/error';
import { Button } from '~/components/ui';
import { cn } from '~/lib/cn';
import { SECTION_HEADING } from '../constants';

interface ResultsErrorProps {
  // The section the message stands in for
  heading?: string;
  // What failed to load: "Couldn’t load {subject}."
  subject?: string;
  // For a results tab, where the tab's label is the visible title
  hideHeading?: boolean;
}

const ResultsError = (
  { heading = 'Results', subject = 'the results', hideHeading = false }: ResultsErrorProps,
  { retry }: ErrorInfo
) => {
  // Next.js keeps visited tabs alive but hidden, so ids can't be fixed
  const id = useId();

  return (
    <section aria-labelledby={id} className="flex flex-col gap-5">
      <h2 id={id} className={cn(hideHeading ? 'sr-only' : SECTION_HEADING)}>
        {heading}
      </h2>
      <div
        role="alert"
        className="flex flex-col items-start gap-4 rounded-xl panel p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <p className="text-pretty text-muted">Couldn&rsquo;t load {subject}. OpenF1 may be busy.</p>
        <Button onClick={() => retry()}>Try again</Button>
      </div>
    </section>
  );
};

/*
 * Wraps the podium, or a results tab's content: if it fails to load (OpenF1 down after retries),
 * only it gives way to a message with "Try again", and the rest of the race page stays.
 */
export const ResultsErrorBoundary = catchError(ResultsError);
