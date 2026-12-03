import { ReactNode } from 'react';
import { PageMessage } from '../PageMessage';

/* The body of a not-found page; `action` is the way back */
export const NotFoundMessage = ({ action }: { action: ReactNode }) => (
  <PageMessage mark="404" eyebrow="Page not found" title="Off the racing line" action={action}>
    There&rsquo;s nothing at this address. The race may not be on the calendar, or the link may be
    wrong.
  </PageMessage>
);
