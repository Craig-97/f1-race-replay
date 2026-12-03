import { startTick } from './startTick';
import { squareOutline } from '~/test/races';

describe('startTick', () => {
  it('crosses the track at the timing line, perpendicular to travel', () => {
    // Heading right (0°): a vertical tick, 2.8% of the width either side of the line
    const tick = startTick(squareOutline);
    expect(tick.x1).toBeCloseTo(250);
    expect(tick.x2).toBeCloseTo(250);
    expect(tick.y1).toBeCloseTo(372);
    expect(tick.y2).toBeCloseTo(428);
  });

  it('turns with the direction of travel', () => {
    const tick = startTick({ ...squareOutline, startAngle: 90 });
    expect(tick.y1).toBeCloseTo(400);
    expect(tick.y2).toBeCloseTo(400);
    expect(Math.abs(tick.x2 - tick.x1)).toBeCloseTo(56);
  });
});
