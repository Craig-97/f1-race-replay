// @vitest-environment node
import { FIRST_SEASON } from '~/lib/season';
import { CircuitLayout } from './circuits';
import circuits from '~/data/circuits.json';

// The committed file itself, as `npm run data:circuits` writes it
const entries = Object.entries(circuits as unknown as Record<string, CircuitLayout[]>);

describe('src/data/circuits.json', () => {
  it('holds at least one layout for each circuit, oldest first', () => {
    expect(entries.length).toBeGreaterThan(0);
    for (const [, layouts] of entries) {
      expect(layouts.length).toBeGreaterThan(0);
      const seasons = layouts.map(layout => layout.from);
      expect(seasons).toEqual(seasons.toSorted((a, b) => a - b));
      expect(new Set(seasons).size).toBe(seasons.length);
      expect(seasons[0]).toBeGreaterThanOrEqual(FIRST_SEASON);
    }
  });

  it.each(entries)('%s has drawable outlines', (_, layouts) => {
    for (const layout of layouts) {
      expect(layout).toMatchObject({
        name: expect.any(String),
        viewBox: [0, 0, 1000, expect.any(Number)],
        start: [expect.any(Number), expect.any(Number)],
        startAngle: expect.any(Number)
      });
      expect(layout.path).toMatch(/^M\d+ \d+(L\d+ \d+)+Z$/);
    }
  });
});
