// @vitest-environment node
import { layoutDistance, SAME_LAYOUT_MAX_METRES } from './layout';
import { buildOutline } from './outline';

const LAP_MS = 90_000;
const SAMPLES = 400;

/*
 * One lap of a circle (radius in metres) as OpenF1 location samples (decimetres), centred at
 * `centre`, with `bump` pushing the track outwards by that many metres over a 300 m stretch (a
 * reshaped corner)
 */
const lap = ({
  radius = 800,
  centre = [0, 0],
  bump = 0,
  jitter = 0
}: {
  radius?: number;
  centre?: [number, number];
  bump?: number;
  jitter?: number;
}) =>
  Array.from({ length: SAMPLES + 1 }, (_, index) => {
    const angle = (index / SAMPLES) * 2 * Math.PI;
    const stretch = (300 / (2 * Math.PI * radius)) * 2 * Math.PI;
    const r = radius + (angle < stretch ? bump * Math.sin((angle / stretch) * Math.PI) : 0);
    // Deterministic wobble, like where the cars ran and GPS noise
    const wobble = jitter * Math.sin(index * 12.9898);
    return {
      time: (index / SAMPLES) * LAP_MS,
      x: (centre[0] + (r + wobble) * Math.cos(angle)) * 10,
      y: (centre[1] + (r + wobble) * Math.sin(angle)) * 10
    };
  });

const outline = (samples: ReturnType<typeof lap>, circuitKey?: number) =>
  buildOutline(samples, { startTime: 0, duration: LAP_MS / 1000, circuitKey });

describe('layoutDistance', () => {
  it('is near zero for the same track', () => {
    expect(layoutDistance(outline(lap({})), outline(lap({})))).toBeLessThan(1);
  });

  it('ignores where OpenF1 puts the track and how the map is turned', () => {
    const moved = outline(lap({ centre: [1500, -700] }), 2);

    expect(layoutDistance(outline(lap({})), moved)).toBeLessThan(1);
  });

  it('keeps the same layout within the limit, with a few metres of noise', () => {
    const noisy = outline(lap({ jitter: 4 }));

    expect(layoutDistance(outline(lap({})), noisy)).toBeLessThan(SAME_LAYOUT_MAX_METRES);
  });

  it('tells a reshaped corner apart', () => {
    const reshaped = outline(lap({ bump: 60 }));

    expect(layoutDistance(outline(lap({})), reshaped)).toBeGreaterThan(SAME_LAYOUT_MAX_METRES);
  });

  it('is the same either way round', () => {
    const a = outline(lap({}));
    const b = outline(lap({ bump: 60 }));

    expect(layoutDistance(a, b)).toBeCloseTo(layoutDistance(b, a), 6);
  });
});
