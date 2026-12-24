'use client';

import { ComponentType, lazy, Suspense } from 'react';

const Nothing: ComponentType = () => null;

/*
 * Parts of the replay whose code is asked for as it comes on screen, not with the page, so the
 * page's own loading stays as light as without them. They pop in where nothing was: the cards have
 * no event yet, and the panels start closed. One that won't load is left out.
 */
const later = (load: () => Promise<ComponentType>) => {
  const Part = lazy(async () => ({ default: await load().catch(() => Nothing) }));
  const Later = () => (
    <Suspense>
      <Part />
    </Suspense>
  );
  return Later;
};

export const DriverPanel = later(() => import('../DriverPanel').then(own => own.DriverPanel));
export const EventCard = later(() => import('../EventCard').then(own => own.EventCard));
export const FeedPanel = later(() => import('../FeedPanel').then(own => own.FeedPanel));
