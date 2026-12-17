// @vitest-environment node
import { sectorSum } from './sectors';

describe('sectorSum', () => {
  it('adds the three sectors', () => {
    expect(sectorSum([21142, 38489, 32363])).toBe(91994);
  });

  it('is null when any sector is missing', () => {
    expect(sectorSum([null, 38489, 32363])).toBeNull();
    expect(sectorSum([21142, 38489, null])).toBeNull();
  });
});
