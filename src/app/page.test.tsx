import { prerender } from 'react-dom/static';
import { screen } from '@testing-library/react';
import { openingLapExcerpt, ReplayTimeline } from '~/lib/replay';
import HomePage from './page';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';
import { withQueryClient } from '~/test/queryClient';
import { makeRace } from '~/test/races';

const data = vi.hoisted(() => ({
  excerpt: null as ReplayTimeline | null,
  latest: true,
  getOpeningLap: vi.fn()
}));

vi.mock('~/lib/data', () => ({
  getLatestRace: async () => (data.latest ? makeRace() : null),
  getSeasonYears: async () => [2024, 2025],
  getSeason: async () => [makeRace()],
  getOpeningLap: data.getOpeningLap
}));

// The cards ask the router for a race's header on hover
vi.mock('next/navigation', async importActual => ({
  ...(await importActual<object>()),
  useRouter: () => ({ prefetch: vi.fn() })
}));

/* Server Components, so render the page the way the server does */
const renderPage = async () => {
  const Wrapper = withQueryClient();
  const { prelude } = await prerender(
    <Wrapper>
      <HomePage />
    </Wrapper>
  );
  document.body.innerHTML = await new Response(prelude).text();
};

const headings = (level: number) =>
  screen.queryAllByRole('heading', { level }).map(heading => heading.textContent);

describe('HomePage', () => {
  beforeEach(() => {
    data.latest = true;
    data.excerpt = openingLapExcerpt(sampleTimeline);
    data.getOpeningLap.mockReset().mockImplementation(async () => data.excerpt);
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('puts the live hero above the season when the latest race has an opening lap', async () => {
    await renderPage();

    expect(data.getOpeningLap).toHaveBeenCalledWith(9839);
    expect(headings(1)).toEqual(['Rewatch every Grand Prix']);
    expect(headings(2)).toEqual(['2025 Season']);
    expect(headings(3)).toEqual(['Abu Dhabi Grand Prix']);
    const hero = screen.getByRole('region', { name: 'Rewatch every Grand Prix' });
    expect(hero).toHaveTextContent('Latest race · Abu Dhabi Grand Prix');
    expect(hero).toHaveTextContent('Here’s the start of the Abu Dhabi Grand Prix.');
    expect(hero).toHaveTextContent('7 Dec 2025 · Yas Marina Circuit, United Arab Emirates');
    expect(hero).toHaveTextContent('VERMax Verstappen');
    expect(screen.getByRole('link', { name: 'Watch full replay' })).toHaveAttribute(
      'href',
      '/races/2025/abu-dhabi/replay'
    );
    expect(screen.getByRole('list', { name: 'Top five' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Watch replay' })).not.toBeInTheDocument();
  });

  it('puts the replay link before the pause button in the tab order', async () => {
    await renderPage();

    const link = screen.getByRole('link', { name: 'Watch full replay' });
    const pause = screen.getByRole('button', { name: 'Pause preview' });
    expect(link.compareDocumentPosition(pause)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('keeps the season heading and the latest race card when there is no opening lap', async () => {
    data.excerpt = null;

    await renderPage();

    expect(headings(1)).toEqual(['2025 Season']);
    expect(screen.getByRole('region', { name: 'Abu Dhabi Grand Prix' })).toHaveTextContent(
      'Latest race'
    );
    expect(screen.getByRole('link', { name: 'Watch replay' })).toBeInTheDocument();
    expect(screen.queryByText('Rewatch every Grand Prix')).not.toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Top five' })).not.toBeInTheDocument();
  });

  it('shows the newest season with no hero, and asks for no replay, before any finish', async () => {
    data.latest = false;

    await renderPage();

    expect(data.getOpeningLap).not.toHaveBeenCalled();
    expect(headings(1)).toEqual(['2025 Season']);
    expect(screen.queryByText('Latest race')).not.toBeInTheDocument();
  });
});
