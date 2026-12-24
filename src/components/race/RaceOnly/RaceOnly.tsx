'use client';

import { ReactNode } from 'react';
import { useSelectedLayoutSegment } from 'next/navigation';
import { SESSION_SEGMENTS } from '../constants';

/* The race's own tab bar (or its skeleton), left out on the pages of the weekend's other sessions */
export const RaceOnly = ({ children }: { children: ReactNode }) => {
  const segment = useSelectedLayoutSegment();
  return segment !== null && SESSION_SEGMENTS.has(segment) ? null : children;
};
