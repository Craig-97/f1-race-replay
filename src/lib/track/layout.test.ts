// @vitest-environment node
import { groupLayouts, layoutDistance, SAME_LAYOUT_MAX_METRES } from './layout';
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
  jitter = 0,
  phase = 0,
  reverse = false
}: {
  radius?: number;
  centre?: [number, number];
  bump?: number;
  jitter?: number;
  /* Where the lap starts, as a fraction of the way round */
  phase?: number;
  /* Clockwise instead of anticlockwise */
  reverse?: boolean;
}) =>
  Array.from({ length: SAMPLES + 1 }, (_, index) => {
    const turn = (index / SAMPLES + phase) % 1;
    const angle = (reverse ? 1 - turn : turn) * 2 * Math.PI;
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

  it('ignores where the timing line is and which way the cars go', () => {
    const base = outline(lap({}));

    // Samples land at other points of the circle: a few metres, well within the limit
    expect(layoutDistance(base, outline(lap({ phase: 0.3 })))).toBeLessThan(5);
    expect(layoutDistance(base, outline(lap({ reverse: true })))).toBeLessThan(5);
  });

  it('is the same either way round', () => {
    const a = outline(lap({}));
    const b = outline(lap({ bump: 60 }));

    expect(layoutDistance(a, b)).toBeCloseTo(layoutDistance(b, a), 6);
  });
});

describe('groupLayouts', () => {
  const same = outline(lap({}));
  const noisy = outline(lap({ jitter: 4 }));
  const reshaped = outline(lap({ bump: 60 }));

  it('keeps one layout while the track is the same, drawn from its newest season', () => {
    const { layouts, comparisons } = groupLayouts([
      { year: 2023, outline: same, drawn: 'a' },
      { year: 2024, outline: noisy, drawn: 'b' },
      { year: 2026, outline: same, drawn: 'c' }
    ]);

    expect(layouts).toEqual([{ from: 2023, drawn: 'c' }]);
    expect(comparisons.map(({ changed }) => changed)).toEqual([true, false, false]);
    expect(comparisons[0]).toEqual({
      year: 2023,
      comparedWith: null,
      distance: null,
      changed: true
    });
    expect(comparisons[1]).toMatchObject({ year: 2024, comparedWith: 2023 });
  });

  it('starts a new layout from the season the track changed', () => {
    const { layouts } = groupLayouts([
      { year: 2023, outline: same, drawn: 'a' },
      { year: 2024, outline: reshaped, drawn: 'b' },
      { year: 2025, outline: reshaped, drawn: 'c' }
    ]);

    expect(layouts).toEqual([
      { from: 2023, drawn: 'a' },
      { from: 2024, drawn: 'c' }
    ]);
  });

  it('starts from the first season it has, when earlier ones are missing', () => {
    expect(groupLayouts([{ year: 2025, outline: same, drawn: 'a' }]).layouts).toEqual([
      { from: 2025, drawn: 'a' }
    ]);
  });

  // Small differences mustn't add up over the years into a "new" layout, nor hide a real one
  it('compares each season with the layout’s first outline, not the season before', () => {
    const halfway = outline(lap({ bump: 15 }));
    const further = outline(lap({ bump: 30 }));
    expect(layoutDistance(same, halfway)).toBeLessThan(SAME_LAYOUT_MAX_METRES);
    expect(layoutDistance(halfway, further)).toBeLessThan(SAME_LAYOUT_MAX_METRES);

    const { layouts } = groupLayouts([
      { year: 2023, outline: same, drawn: 'a' },
      { year: 2024, outline: halfway, drawn: 'b' },
      { year: 2025, outline: further, drawn: 'c' }
    ]);

    expect(layouts.map(({ from }) => from)).toEqual([2023, 2025]);
  });

  it('has no layouts without seasons', () => {
    expect(groupLayouts([])).toEqual({ layouts: [], comparisons: [] });
  });
});
