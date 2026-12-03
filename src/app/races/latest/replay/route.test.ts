// @vitest-environment node
import { getLatestRace } from '~/lib/data';
import { Race } from '~/lib/season';
import { GET } from './route';

vi.mock('~/lib/data', () => ({ getLatestRace: vi.fn() }));

describe('GET /races/latest/replay', () => {
  it('redirects (307) to the latest race’s replay with a relative Location', async () => {
    vi.mocked(getLatestRace).mockResolvedValueOnce({ year: 2026, slug: 'qatar' } as Race);
    const response = await GET();

    expect(response.status).toBe(307);
    expect(response.headers.get('Location')).toBe('/races/2026/qatar/replay');
  });

  it('is 404 before the first race has finished', async () => {
    vi.mocked(getLatestRace).mockResolvedValueOnce(null);

    expect((await GET()).status).toBe(404);
  });
});
