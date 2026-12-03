import { CircuitOutline } from '~/lib/track';

// Half the tick's length, as a share of the viewBox width
const HALF_LENGTH = 0.028;

/* A short line across the track at the timing line, as SVG line coordinates */
export const startTick = ({ start: [x, y], startAngle, viewBox }: CircuitOutline) => {
  const radians = (startAngle * Math.PI) / 180;
  const half = viewBox[2] * HALF_LENGTH;
  // Perpendicular to the direction of travel
  const dx = -Math.sin(radians) * half;
  const dy = Math.cos(radians) * half;
  return { x1: x - dx, y1: y - dy, x2: x + dx, y2: y + dy };
};
