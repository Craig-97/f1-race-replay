'use client';

import { ReactNode } from 'react';
import { MotionConfig } from 'motion/react';

/* Every Motion animation follows the visitor's reduced-motion setting */
export const MotionProvider = ({ children }: { children: ReactNode }) => (
  <MotionConfig reducedMotion="user">{children}</MotionConfig>
);
