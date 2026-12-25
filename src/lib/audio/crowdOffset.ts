import { CROWD_LENGTH, CROWD_PEAK } from './crowd';

/*
 * How far into the crowd's recording the replay is at `time`, so that it peaks at lights out at
 * any speed (the recording itself always plays at its own); null before it starts and after it.
 */
export const crowdOffsetAt = (
  time: number,
  { lightsOut, speed }: { lightsOut: number; speed: number }
) => {
  const offset = CROWD_PEAK + (time - lightsOut) / speed;
  return offset >= 0 && offset < CROWD_LENGTH ? offset : null;
};
