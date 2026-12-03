import Link from 'next/link';
import { Button, buttonVariants } from '~/components/ui';
import { ROUTES } from '~/constants';
import { PageMessage } from '../PageMessage';

interface ErrorMessageProps {
  // What failed to load: "this page", "this race"
  subject: string;
  // The error boundary's retry: fetches and renders the segment again
  onRetry: () => void;
}

/* The body of an error page (error.tsx): a page that failed to load, most likely OpenF1 */
export const ErrorMessage = ({ subject, onRetry }: ErrorMessageProps) => (
  <PageMessage
    mark="DNF"
    eyebrow="Something went wrong"
    title="Red flag"
    action={
      <>
        <Button variant="primary" size="lg" onClick={onRetry}>
          Try again
        </Button>
        <Link href={ROUTES.home} className={buttonVariants({ size: 'lg' })}>
          Go to the calendar
        </Link>
      </>
    }>
    Couldn&rsquo;t load {subject}. OpenF1, where the race data comes from, may be busy. Try again in
    a moment.
  </PageMessage>
);
