// @vitest-environment node
import { cacheLife } from 'next/cache';
import { getBuiltRace } from './builtRace';
import { getLatestRace } from './season';
import { makeRace } from '~/test/races';

vi.mock('next/cache', () => ({ cacheLife: vi.fn() }));
vi.mock('./season', () => ({ getLatestRace: vi.fn() }));

beforeEach(() => {
  vi.clearAllMocks();
});

describe('getBuiltRace', () => {
  // An explicit `max` outlasts the hourly latest race read inside it
  it('is the latest race, kept for good', async () => {
    const race = makeRace({ year: 2026, slug: 'abu-dhabi' });
    vi.mocked(getLatestRace).mockResolvedValue(race);

    expect(await getBuiltRace()).toBe(race);
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith('max');
  });

  it('is null when there is no latest race', async () => {
    vi.mocked(getLatestRace).mockResolvedValue(null);

    expect(await getBuiltRace()).toBeNull();
  });
});
