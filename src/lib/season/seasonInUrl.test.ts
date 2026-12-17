import { seasonInUrl } from './seasonInUrl';

describe('seasonInUrl', () => {
  it.each(['2023', '2025', '2099'])('is the season of a race URL in %s', year => {
    expect(seasonInUrl({ year, slug: 'abu-dhabi' })).toBe(Number(year));
  });

  it.each(['2022', 'abc', '02025', '2025.0', ' 2025', '20255'])(
    'is undefined for the year "%s"',
    year => {
      expect(seasonInUrl({ year, slug: 'abu-dhabi' })).toBeUndefined();
    }
  );

  // The season page is only missing for a year we don't show: never link back to it
  it('is undefined on the season page itself', () => {
    expect(seasonInUrl({ year: '2025' })).toBeUndefined();
  });

  it('is undefined with no params', () => {
    expect(seasonInUrl({})).toBeUndefined();
  });
});
