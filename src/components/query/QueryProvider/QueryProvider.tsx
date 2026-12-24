'use client';

import { ReactNode, useState } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { getQueryClient } from '~/lib/queryClient';

/*
 * TanStack Query, around only the pages that fetch in the browser (the replays and Compare): in
 * the root layout it would be ~15 KB on every page.
 */
export const QueryProvider = ({ children }: { children: ReactNode }) => {
  const [client] = useState(getQueryClient);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
};
