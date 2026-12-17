import 'server-only';
import { unstable_rethrow } from 'next/navigation';

/*
 * Rethrows a failure read from another cached function (a nested `'use cache'`) as a new error.
 * In a production build, an error crossing a cache boundary arrives with its message hidden, and
 * Next's error handler skips such errors during build-time prerendering. The outer fill then ends
 * as if it succeeded, and its entry is stored holding the error with the default profile (15
 * minutes) in the shared remote cache. A new error with its own message makes the fill fail,
 * so nothing is stored. Next's own control-flow errors pass through untouched.
 */
export const rethrowFresh = (label: string, error: unknown): never => {
  unstable_rethrow(error);
  throw new Error(`${label} failed`, { cause: error });
};
