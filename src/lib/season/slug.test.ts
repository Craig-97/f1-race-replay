// @vitest-environment node
import { assignSlugs, slugify } from './slug';

describe('slugs', () => {
  const race = (name: string, location: string) => ({
    name,
    location,
    isCancelled: false
  });

  it('drops "Grand Prix", strips accents and kebab-cases', () => {
    expect(
      assignSlugs([
        race('São Paulo Grand Prix', 'São Paulo'),
        race('Abu Dhabi Grand Prix', 'Yas Island'),
        race('Mexico City Grand Prix', 'Mexico City'),
        race('Emilia Romagna Grand Prix', 'Imola')
      ])
    ).toEqual(['sao-paulo', 'abu-dhabi', 'mexico-city', 'emilia-romagna']);
  });

  it('appends the location to races of the year that share a slug', () => {
    expect(
      assignSlugs([
        race('Bahrain Grand Prix', 'Sakhir'),
        race('Australian Grand Prix', 'Melbourne'),
        race('Bahrain Grand Prix', 'Kuala Lumpur')
      ])
    ).toEqual(['bahrain-sakhir', 'australian', 'bahrain-kuala-lumpur']);
  });

  it('gives cancelled races no slug and leaves them out of the duplicate check', () => {
    // 2026: Bahrain at Sakhir was cancelled, the later "Bahrain Grand Prix" ran in Kuala Lumpur
    expect(
      assignSlugs([
        { ...race('Bahrain Grand Prix', 'Sakhir'), isCancelled: true },
        race('Bahrain Grand Prix', 'Kuala Lumpur')
      ])
    ).toEqual([null, 'bahrain']);
  });

  it('slugifies locations with accents and spaces', () => {
    expect(slugify('Montréal')).toBe('montreal');
    expect(slugify('  Spa-Francorchamps ')).toBe('spa-francorchamps');
  });
});
