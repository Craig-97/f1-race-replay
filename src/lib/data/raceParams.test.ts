import { WeekendSession } from '~/lib/season';
import { replayableQualifying, sessionRaceFrom } from './raceParams';
import { getRace, getSeasonYears } from './season';
import { makeRace } from '~/test/races';

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('not found');
  },
  redirect: (href: string) => {
    throw new Error(`redirect ${href}`);
  }
}));
vi.mock('./season', () => ({ getRace: vi.fn(), getSeasonYears: vi.fn() }));

const params = Promise.resolve({ year: '2026', slug: 'chinese' });
const session = (fields: Partial<WeekendSession>): WeekendSession => ({
  kind: 'practice-1',
  sessionKey: 1,
  startsAt: '2026-03-13T03:30:00Z',
  endsAt: '2026-03-13T04:30:00Z',
  status: 'finished',
  ...fields
});

describe('sessionRaceFrom', () => {
  beforeEach(() => {
    vi.mocked(getSeasonYears).mockResolvedValue([2026]);
    vi.mocked(getRace).mockResolvedValue(
      makeRace({
        year: 2026,
        slug: 'chinese',
        status: 'upcoming',
        sessions: [
          session({}),
          session({ kind: 'sprint', sessionKey: 2, status: 'pending' }),
          session({ kind: 'qualifying', sessionKey: 3, status: 'upcoming' })
        ]
      })
    );
  });

  it('finds the race of a session that has been run, before the race too', async () => {
    expect((await sessionRaceFrom(params, 'practice-1')).slug).toBe('chinese');
  });

  it.each(['sprint', 'qualifying', 'practice-2'] as const)(
    'goes to the race page for %s, not run yet or not part of the weekend',
    async kind => {
      await expect(sessionRaceFrom(params, kind)).rejects.toThrow('redirect /races/2026/chinese');
    }
  );

  it('is not found for an unknown race', async () => {
    vi.mocked(getRace).mockResolvedValue(null);
    await expect(sessionRaceFrom(params, 'practice-1')).rejects.toThrow('not found');
  });
});

describe('replayableQualifying', () => {
  it('is the finished session as a race of its own, and null otherwise', async () => {
    vi.mocked(getRace).mockResolvedValue(
      makeRace({
        slug: 'chinese',
        sessions: [
          session({ kind: 'qualifying', sessionKey: 3 }),
          session({ kind: 'sprint-qualifying', sessionKey: 4, status: 'pending' })
        ]
      })
    );
    expect(await replayableQualifying(params, 'qualifying')).toMatchObject({
      sessionKey: 3,
      slug: 'chinese',
      winner: undefined
    });
    expect(await replayableQualifying(params, 'sprint-qualifying')).toBeNull();
    vi.mocked(getRace).mockResolvedValue(null);
    expect(await replayableQualifying(params, 'qualifying')).toBeNull();
  });
});
