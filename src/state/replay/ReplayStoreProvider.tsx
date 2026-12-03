'use client';

import { createContext, ReactNode, use, useState } from 'react';
import { useStore } from 'zustand';
import { DecodedTimeline } from '~/lib/replay';
import { createReplayStore, ReplayState, ReplayStore } from './replayStore';

const ReplayStoreContext = createContext<ReplayStore | null>(null);

interface Props {
  timeline: DecodedTimeline;
  children: ReactNode;
}

/*
 * Gives everything under it one replay's player state. The store is created once per mount;
 * key the provider by session key so another race starts fresh.
 */
export const ReplayStoreProvider = ({ timeline, children }: Props) => {
  const [store] = useState(() => createReplayStore({ timeline }));
  return <ReplayStoreContext value={store}>{children}</ReplayStoreContext>;
};

/* The store itself, for code that reads it outside render (the clock loop, event handlers) */
export const useReplayStoreApi = () => {
  const store = use(ReplayStoreContext);
  if (!store) throw new Error('useReplayStoreApi needs a ReplayStoreProvider above it');
  return store;
};

/* One value: `useReplayStore(s => s.speed)`; more: `useReplayStore(useShallow(s => ({ … })))` */
export const useReplayStore = <T,>(selector: (s: ReplayState) => T) =>
  useStore(useReplayStoreApi(), selector);
