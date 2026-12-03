'use client';

import { ReactNode, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

/*
 * TanStack Query for the one thing the browser fetches: replay timelines from our route
 * handler. The client is made once per mount, never at module level, so a server render never
 * shares one between requests.
 */
export const QueryProvider = ({ children }: { children: ReactNode }) => {
  const [client] = useState(() => new QueryClient());
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
};
