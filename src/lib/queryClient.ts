import { QueryClient } from '@tanstack/react-query';

let browserClient: QueryClient | undefined;

/*
 * The browser's one QueryClient, so what a link fetches ahead is there when the replay opens. A
 * server render gets its own, never shared between requests.
 */
export const getQueryClient = () => {
  if (typeof window === 'undefined') return new QueryClient();
  if (!browserClient) {
    browserClient = new QueryClient();
    // A fetch paused in a hidden or offline tab only resumes on a mounted client, and a link's fetch
    // may run on a page with no provider to mount it
    browserClient.mount();
  }
  return browserClient;
};
