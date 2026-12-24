import { QueryClient } from '@tanstack/react-query';

let browserClient: QueryClient | undefined;

/*
 * The browser's one QueryClient, so what a link fetches ahead is there when the replay opens. A
 * server render gets its own, never shared between requests.
 */
export const getQueryClient = () => {
  if (typeof window === 'undefined') return new QueryClient();
  return (browserClient ??= new QueryClient());
};
