// @vitest-environment node
import { driverName } from './driverName';

describe('driverName', () => {
  it('title-cases capitalised surnames only', () => {
    expect(driverName('Max VERSTAPPEN')).toBe('Max Verstappen');
    expect(driverName('Nyck DE VRIES')).toBe('Nyck De Vries');
    expect(driverName('Andrea Kimi ANTONELLI')).toBe('Andrea Kimi Antonelli');
    expect(driverName('Nico HÜLKENBERG')).toBe('Nico Hülkenberg');
  });
});
