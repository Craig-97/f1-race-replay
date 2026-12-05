'use client';

import { ViewTransition } from 'react';
import { motion, MotionValue, useReducedMotion, useTransform } from 'motion/react';
import { announceMorph, useMorphArrival, useOutlineDraw } from '~/hooks';
import { CircuitOutline as CircuitShape, startTick } from '~/lib/track';
import { MORPH_FRAME_CLASS, MORPH_SHARE } from './constants';

interface CircuitOutlineProps {
  outline: CircuitShape;
  /*
   * How much of the line is drawn (0 → 1), driven by the parent (a card drawing once it scrolls
   * in). Without it the outline draws itself on mount over `drawDuration` seconds.
   */
  progress?: MotionValue<number>;
  drawDuration?: number;
  teamColour?: string;
  /*
   * none: neutral line. always: the line in the team colour (the latest race hero).
   * hover: neutral, cross-fading to the team colour with a dot lapping the circuit while a
   * parent is in its `active` variant (a card hovered or focused).
   */
  tint?: 'none' | 'always' | 'hover';
  className?: string;
  /*
   * Pairs this outline with the one of the same name on the page a card navigation leaves or
   * reaches, so it flies between them. Unique among the outlines on screen.
   */
  transitionName?: string;
}

const LINE = {
  fill: 'none',
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  vectorEffect: 'non-scaling-stroke'
} as const;

/* A circuit drawn as a line with a start/finish tick. Decorative: the race is named nearby. */
export const CircuitOutline = ({
  outline,
  progress,
  drawDuration = 1.6,
  teamColour,
  tint = 'none',
  className,
  transitionName
}: CircuitOutlineProps) => {
  const reduceMotion = useReducedMotion();
  const ownProgress = useOutlineDraw({ duration: drawDuration, enabled: !progress });
  const drawn = progress ?? ownProgress;
  useMorphArrival({ name: transitionName, progress: drawn });
  // The tick appears as the line closes the lap
  const tickOpacity = useTransform(drawn, [0.85, 1], [0, 1]);
  const tick = startTick(outline);
  const lineColour = tint === 'always' && teamColour ? teamColour : 'rgb(255 255 255 / 0.55)';
  const fade = reduceMotion ? { duration: 0 } : { duration: 0.2, ease: 'easeOut' as const };

  const drawing = (
    <svg
      viewBox={outline.viewBox.join(' ')}
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
      className={className}>
      {/* The track bed, visible from the first paint while the line draws over it */}
      <path d={outline.path} stroke="rgb(255 255 255 / 0.07)" strokeWidth={7} {...LINE} />
      <motion.path
        d={outline.path}
        stroke={lineColour}
        strokeWidth={2}
        style={{ pathLength: drawn }}
        {...LINE}
      />
      {tint === 'hover' && teamColour ? (
        <motion.path
          d={outline.path}
          stroke={teamColour}
          strokeWidth={2.5}
          style={{ pathLength: drawn }}
          variants={{
            rest: { opacity: 0, transition: fade },
            active: { opacity: 1, transition: fade }
          }}
          {...LINE}
        />
      ) : null}
      <motion.line
        {...tick}
        stroke="var(--color-text)"
        strokeWidth={2.5}
        style={{ opacity: tickOpacity }}
        {...LINE}
      />
      {tint === 'hover' && teamColour ? (
        // One lap of the circuit along the outline itself (offset-distance, composited). Always
        // rendered so the server HTML matches; with reduced motion it just never shows.
        <motion.g
          style={{ offsetPath: `path('${outline.path}')`, offsetRotate: '0deg' }}
          variants={{
            rest: {
              opacity: 0,
              offsetDistance: '0%',
              transition: {
                opacity: { duration: 0.15 },
                offsetDistance: { delay: 0.15, duration: 0 }
              }
            },
            active: reduceMotion
              ? { opacity: 0 }
              : {
                  opacity: [0, 1, 1, 0],
                  offsetDistance: ['0%', '100%'],
                  transition: { duration: 1.6, ease: 'linear', times: [0, 0.05, 0.9, 1] }
                }
          }}>
          {/* White on the tinted line, with a halo in the team colour */}
          <circle r={36} fill={teamColour} opacity={0.4} />
          <circle r={15} fill="var(--color-text)" />
        </motion.g>
      ) : null}
    </svg>
  );

  if (!transitionName) return drawing;

  const [, , width, height] = outline.viewBox;
  // As a fraction, not its quotient: shorter in the HTML of a season of cards
  const shape = `${width} / ${height}`;

  return (
    <div className={MORPH_FRAME_CLASS}>
      <ViewTransition
        name={transitionName}
        share={MORPH_SHARE}
        default="none"
        onShare={() => announceMorph(transitionName)}>
        {/* The circuit's own shape on both pages, so the morph moves and scales it unstretched */}
        <div
          className="max-h-full max-w-full"
          style={{ width: `min(100cqw, 100cqh * ${shape})`, aspectRatio: shape }}>
          {drawing}
        </div>
      </ViewTransition>
    </div>
  );
};
