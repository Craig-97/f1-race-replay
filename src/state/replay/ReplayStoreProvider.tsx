'use client';

import { createContext, ReactNode, use, useState } from 'react';
import { useStore } from 'zustand';
import { DecodedTimeline, SessionKind } from '~/lib/replay';
import { createReplayStore, ReplayState, ReplayStore } from './replayStore';

const ReplayStoreContext = createContext<ReplayStore | null>(null);

interface Props {
  /* Undefined while it loads: there is no store until it arrives */
  timeline: DecodedTimeline | undefined;
  /* How the kind of session works; a race's by default */
  session?: SessionKind;
  children: ReactNode;
}

/*
 * Gives everything under it one replay's player state. The store is created once per mount, as
 * soon as the timeline is there, without remounting the children; key an ancestor by session
 * key so another race starts fresh.
 */
export const ReplayStoreProvider = ({ timeline, session, children }: Props) => {
  const [store, setStore] = useState(() =>
    timeline ? createReplayStore({ timeline, session }) : null
  );
  // Adjusting state while rendering, when the timeline arrives
  if (!store && timeline) setStore(createReplayStore({ timeline, session }));
  return <ReplayStoreContext value={store}>{children}</ReplayStoreContext>;
};

/* Whether the timeline has arrived, so the store hooks below can be used */
export const useReplayStoreReady = () => use(ReplayStoreContext) !== null;

/* The store itself, for code that reads it outside render (the clock loop, event handlers) */
export const useReplayStoreApi = () => {
  const store = use(ReplayStoreContext);
  if (!store) {
    throw new Error('useReplayStoreApi needs a ReplayStoreProvider with a timeline above it');
  }
  return store;
};

/* One value: `useReplayStore(s => s.speed)`; more: `useReplayStore(useShallow(s => ({ … })))` */
export const useReplayStore = <T,>(selector: (s: ReplayState) => T) =>
  useStore(useReplayStoreApi(), selector);
