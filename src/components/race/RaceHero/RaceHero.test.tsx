import { QueryClient } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { replayTimelineQuery } from '~/lib/replay/query';
import { RaceHero } from './RaceHero';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';
import { withQueryClient } from '~/test/queryClient';
import { makeRace, squareOutline } from '~/test/races';

vi.mock('react', async importActual =>
  (await import('~/test/viewTransitions')).withMarkedTransitions(await importActual())
);

describe('RaceHero', () => {
  it('names its circuit as the race’s card does', () => {
    const { container } = render(<RaceHero race={makeRace()} outline={squareOutline} />, {
      wrapper: withQueryClient()
    });
    expect(container.querySelector('[data-transition]')).toHaveAttribute(
      'data-transition',
      'circuit-9839'
    );
  });

  it('shows round, date, name and circuit, and links to the season and the replay', () => {
    render(<RaceHero race={makeRace()} outline={squareOutline} />, { wrapper: withQueryClient() });
    expect(screen.getByText('Round 24 · 7 Dec 2025')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Abu Dhabi Grand Prix' })
    ).toBeInTheDocument();
    expect(screen.getByText('Yas Marina Circuit, United Arab Emirates')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'All 2025 races' })).toHaveAttribute(
      'href',
      '/races/2025'
    );
    expect(screen.getByRole('link', { name: 'Watch replay' })).toHaveAttribute(
      'href',
      '/races/2025/abu-dhabi/replay'
    );
  });

  it.each(['upcoming', 'pending'] as const)(
    'says when the replay will be ready for a %s race',
    status => {
      render(<RaceHero race={makeRace({ status, winner: undefined })} />, {
        wrapper: withQueryClient()
      });
      expect(screen.getByText('Replay available a few hours after the race.')).toBeInTheDocument();
      expect(screen.queryByRole('link', { name: 'Watch replay' })).not.toBeInTheDocument();
    }
  );
  describe('Watch replay', () => {
    const fetchMock = vi.fn<typeof fetch>();

    beforeEach(() => {
      fetchMock.mockReset();
      fetchMock.mockImplementation(async () => Response.json(sampleTimeline));
      vi.stubGlobal('fetch', fetchMock);
    });

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    const renderHero = () => {
      const client = new QueryClient();
      render(<RaceHero race={makeRace()} outline={squareOutline} />, {
        wrapper: withQueryClient(client)
      });
      const cached = () => client.getQueryData(replayTimelineQuery(9839).queryKey);
      return { cached, link: screen.getByRole('link', { name: 'Watch replay' }) };
    };

    it('prefetches the race’s timeline once on hover', async () => {
      const { cached, link } = renderHero();
      expect(fetchMock).not.toHaveBeenCalled();

      await userEvent.hover(link);
      await waitFor(() => expect(cached()).toBeDefined());
      await userEvent.unhover(link);
      await userEvent.hover(link);

      expect(fetchMock).toHaveBeenCalledOnce();
      expect(fetchMock).toHaveBeenCalledWith('/api/replays/9839');
    });

    it('prefetches on a touch', async () => {
      const { cached, link } = renderHero();

      fireEvent.pointerDown(link, { pointerType: 'touch' });

      await waitFor(() => expect(cached()).toBeDefined());
      expect(fetchMock).toHaveBeenCalledOnce();
    });

    it('prefetches on keyboard focus', async () => {
      const { cached, link } = renderHero();

      link.focus();

      await waitFor(() => expect(cached()).toBeDefined());
      expect(fetchMock).toHaveBeenCalledOnce();
    });
  });
});
