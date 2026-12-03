// @vitest-environment node
import { driverName, driverSurname } from './driverName';

describe('driverName', () => {
  it('title-cases capitalised surnames only', () => {
    expect(driverName('Max VERSTAPPEN')).toBe('Max Verstappen');
    expect(driverName('Nyck DE VRIES')).toBe('Nyck De Vries');
    expect(driverName('Andrea Kimi ANTONELLI')).toBe('Andrea Kimi Antonelli');
    expect(driverName('Nico HÜLKENBERG')).toBe('Nico Hülkenberg');
  });
});

describe('driverSurname', () => {
  it("uses OpenF1's last name, with the same casing", () => {
    expect(driverSurname({ fullName: 'Max VERSTAPPEN', lastName: 'Verstappen' })).toBe(
      'Verstappen'
    );
    expect(driverSurname({ fullName: 'Nico HÜLKENBERG', lastName: 'HÜLKENBERG' })).toBe(
      'Hülkenberg'
    );
    expect(driverSurname({ fullName: 'Nyck DE VRIES', lastName: 'de Vries' })).toBe('de Vries');
  });

  it('falls back to the capitalised words of the full name', () => {
    expect(driverSurname({ fullName: 'Nyck DE VRIES', lastName: null })).toBe('De Vries');
    expect(driverSurname({ fullName: 'Andrea Kimi ANTONELLI', lastName: '  ' })).toBe('Antonelli');
    expect(driverSurname({ fullName: 'ZHOU Guanyu', lastName: null })).toBe('Zhou');
  });

  it('falls back to the last word when no word is in capitals', () => {
    expect(driverSurname({ fullName: 'Max Verstappen', lastName: null })).toBe('Verstappen');
    expect(driverSurname({ fullName: 'Car 6', lastName: null })).toBe('6');
  });
});
