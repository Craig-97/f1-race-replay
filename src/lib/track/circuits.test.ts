// @vitest-environment node
import { getCircuitOutline } from './circuits';

vi.mock('~/data/circuits.json', () => {
  const layout = (from: number, path: string) => ({
    from,
    name: 'Circuit',
    path,
    viewBox: [0, 0, 1000, 600],
    start: [10, 20],
    startAngle: 90
  });
  return {
    default: {
      // Reshaped for 2025
      '7': [layout(2023, 'M0 0L1 1Z'), layout(2025, 'M0 0L2 2Z')],
      '10': [layout(2024, 'M0 0L3 3Z')],
      '11': []
    }
  };
});

describe('getCircuitOutline', () => {
  it('draws a season with the layout raced that year', () => {
    expect(getCircuitOutline({ circuitKey: 7, year: 2023 })?.path).toBe('M0 0L1 1Z');
    expect(getCircuitOutline({ circuitKey: 7, year: 2024 })?.path).toBe('M0 0L1 1Z');
    expect(getCircuitOutline({ circuitKey: 7, year: 2025 })?.path).toBe('M0 0L2 2Z');
    expect(getCircuitOutline({ circuitKey: 7, year: 2026 })?.path).toBe('M0 0L2 2Z');
  });

  it('uses the first layout for a season before it', () => {
    expect(getCircuitOutline({ circuitKey: 10, year: 2023 })?.path).toBe('M0 0L3 3Z');
  });

  it('returns the outline without its first season', () => {
    expect(getCircuitOutline({ circuitKey: 10, year: 2024 })).toEqual({
      name: 'Circuit',
      path: 'M0 0L3 3Z',
      viewBox: [0, 0, 1000, 600],
      start: [10, 20],
      startAngle: 90
    });
  });

  it('is undefined for a circuit not in the file, or with no layouts', () => {
    expect(getCircuitOutline({ circuitKey: 99999, year: 2024 })).toBeUndefined();
    expect(getCircuitOutline({ circuitKey: 11, year: 2024 })).toBeUndefined();
  });
});
