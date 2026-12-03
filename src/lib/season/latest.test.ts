// @vitest-environment node
import { pickLatestRace } from './latest';
import { Race } from './types';

describe('pickLatestRace', () => {
  const race = (fields: Pick<Race, 'slug' | 'status' | 'endsAt'>) => fields as Race;

  it('picks the finished race with the greatest date_end', () => {
    const current = [
      race({ slug: 'las-vegas', status: 'finished', endsAt: '2026-11-22T06:00:00.000Z' }),
      race({ slug: 'qatar', status: 'finished', endsAt: '2026-11-29T18:00:00.000Z' }),
      race({ slug: 'sao-paulo', status: 'finished', endsAt: '2026-11-08T19:00:00.000Z' })
    ];
    expect(pickLatestRace({ current, previous: [] })?.slug).toBe('qatar');
  });

  it('skips pending, upcoming and cancelled races', () => {
    const current = [
      race({ slug: 'qatar', status: 'finished', endsAt: '2026-11-29T18:00:00.000Z' }),
      race({ slug: 'abu-dhabi', status: 'pending', endsAt: '2026-12-06T15:00:00.000Z' }),
      race({ slug: 'extra', status: 'upcoming', endsAt: '2026-12-13T15:00:00.000Z' }),
      race({ slug: 'saudi-arabian', status: 'cancelled', endsAt: '2026-12-20T15:00:00.000Z' })
    ];
    expect(pickLatestRace({ current, previous: [] })?.slug).toBe('qatar');
  });

  it('falls back to the previous season when the current one has none finished', () => {
    const current = [
      race({ slug: 'australian', status: 'pending', endsAt: '2027-03-07T06:00:00.000Z' })
    ];
    const previous = [
      race({ slug: 'qatar', status: 'finished', endsAt: '2026-11-29T18:00:00.000Z' }),
      race({ slug: 'abu-dhabi', status: 'finished', endsAt: '2026-12-06T15:00:00.000Z' })
    ];
    expect(pickLatestRace({ current, previous })?.slug).toBe('abu-dhabi');
  });

  it('is undefined when neither season has a finished race', () => {
    expect(pickLatestRace({ current: [], previous: [] })).toBeUndefined();
  });
});
