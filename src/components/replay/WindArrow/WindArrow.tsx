'use client';

import { m } from 'motion/react';
import { useShortestAngle } from '~/hooks';

/* An arrow turned to `angle` degrees on SVG axes (0 = right, 90 = down). Decorative. */
export const WindArrow = ({ angle }: { angle: number }) => {
  const rotate = useShortestAngle(angle);

  return (
    <m.svg
      aria-hidden="true"
      data-angle={angle}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ rotate }}
      className="size-3.5 shrink-0">
      <path d="M4 12h16M14 6l6 6-6 6" />
    </m.svg>
  );
};
