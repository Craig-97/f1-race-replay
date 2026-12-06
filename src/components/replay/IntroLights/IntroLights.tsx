import { CSSProperties } from 'react';
import { cn } from '~/lib/cn';
import { LIGHT_COUNT } from '~/lib/replay';
import { BAR_CLASS, HOUSING_CLASS, WRAPPER_CLASS } from '../StartLights/constants';
import { CORE_CLASS, GLOW_CLASS, LAMP_CLASS } from '../StartLightsLamp/constants';
import { COLUMN_STEP, FIRST_LIGHT } from './constants';

const COLUMNS = Array.from({ length: LIGHT_COUNT }, (_, index) => index);

/* When a column lights, for its lamps' CSS animations */
const delayOf = (column: number) =>
  ({ '--lamp-delay': `${(FIRST_LIGHT + column * COLUMN_STEP).toFixed(1)}s` }) as CSSProperties;

const Lamp = () => (
  <div className={LAMP_CLASS}>
    <span className={cn(GLOW_CLASS, 'intro-lamp-glow')} />
    <span className={cn(CORE_CLASS, 'intro-lamp-core')} />
  </div>
);

/*
 * The landing intro's start-light gantry over the top of the map. All CSS, so it plays from first
 * paint without waiting for hydration, and only inside `data-intro="play"` (`IntroScope`).
 * Decorative.
 */
export const IntroLights = () => (
  <div aria-hidden="true" className="intro-only">
    <div className={cn(WRAPPER_CLASS, 'intro-countdown')}>
      <div className={cn(BAR_CLASS, 'intro-gantry')}>
        {COLUMNS.map(column => (
          <div key={column} className={HOUSING_CLASS} style={delayOf(column)}>
            <Lamp />
            <Lamp />
          </div>
        ))}
      </div>
    </div>
  </div>
);
