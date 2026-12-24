import { linePath, nearestSeries, niceTicks, stepAt, valueY } from './scale';
import { ChartSeries } from './types';

const domain = { min: 0, max: 10 };
const series = (id: string, values: ChartSeries['values']): ChartSeries => ({
  id,
  label: id,
  name: id,
  colour: '#FFFFFF',
  dashed: false,
  values
});

describe('linePath', () => {
  it('joins the values over a 100 × 100 box, larger ones higher', () => {
    expect(linePath([0, 5, 10], domain)).toBe('M0 100L50 50L100 0');
    expect(linePath([1, 2], { min: 1, max: 2, inverted: true })).toBe('M0 0L100 100');
  });

  it('breaks where there is no value and draws a lone one as a dot', () => {
    expect(linePath([0, null, 5, null, 10, 10], domain)).toBe('M0 100h0M40 50h0M80 0L100 0');
    expect(linePath([], domain)).toBe('');
    expect(linePath([5], domain)).toBe('M0 50h0');
  });
});

describe('niceTicks', () => {
  it.each([
    [{ min: 0, max: 437 }, [0, 200, 400]],
    [{ min: -3.2, max: 12.9 }, [0, 5, 10]],
    [{ min: 0.05, max: 0.31 }, [0.1, 0.2, 0.3]],
    [{ min: 5, max: 5 }, []]
  ])('rounds the ticks of %o', (range, expected) => {
    expect(niceTicks(range).map(tick => tick.at)).toEqual(expected);
  });

  it('writes them with a format', () => {
    expect(niceTicks({ min: 0, max: 2 }, { count: 2, format: at => `${at} s` })[1]).toEqual({
      at: 1,
      label: '1 s'
    });
  });
});

describe('picking', () => {
  it('finds the step under the pointer, clamped to the plot', () => {
    expect([-0.2, 0, 0.51, 1.3].map(share => stepAt(share, 11))).toEqual([0, 0, 5, 10]);
  });

  it('finds the nearest line at a step, passing over those that have ended', () => {
    const lines = [series('a', [0, 10]), series('b', [5, null])];
    expect(nearestSeries(lines, { step: 0, share: 0.4, domain })).toBe('b');
    expect(nearestSeries(lines, { step: 1, share: 1, domain })).toBe('a');
    expect(nearestSeries([], { step: 0, share: 0, domain })).toBeNull();
  });

  it('puts every value in the middle of an empty range', () => {
    expect(valueY(3, { min: 3, max: 3 })).toBe(50);
  });
});
