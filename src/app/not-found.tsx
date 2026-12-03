import { Metadata } from 'next';
import Link from 'next/link';
import { NotFoundMessage } from '~/components/layout';
import { buttonVariants } from '~/components/ui';
import { ROUTES } from '~/constants';

export const metadata: Metadata = {
  title: 'Page not found'
};

export default function NotFound() {
  return (
    <NotFoundMessage
      action={
        <Link href={ROUTES.home} className={buttonVariants({ variant: 'primary', size: 'lg' })}>
          Go to the calendar
        </Link>
      }
    />
  );
}
