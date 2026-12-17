import { QueryClient } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { replayTimelineQuery } from '~/lib/replay/query';
import { LatestRaceHero } from './LatestRaceHero';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';
import { withQueryClient } from '~/test/queryClient';
import { makeRace, squareOutline } from '~/test/races';

describe('LatestRaceHero', () => {
  it('names the race, its date and winner, and links to its replay', () => {
    render(<LatestRaceHero race={makeRace()} outline={squareOutline} />, {
      wrapper: withQueryClient()
    });
    const section = screen.getByRole('region', { name: 'Abu Dhabi Grand Prix' });
    expect(section).toHaveTextContent('Latest race');
    expect(section).toHaveTextContent('7 Dec 2025');
    expect(section).toHaveTextContent('VERMax Verstappen');
    expect(screen.getByRole('link', { name: 'Watch replay' })).toHaveAttribute(
      'href',
      '/races/2025/abu-dhabi/replay'
    );
  });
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

    const renderLatest = () => {
      const client = new QueryClient();
      render(<LatestRaceHero race={makeRace()} outline={squareOutline} />, {
        wrapper: withQueryClient(client)
      });
      const cached = () => client.getQueryData(replayTimelineQuery(9839).queryKey);
      return { cached, link: screen.getByRole('link', { name: 'Watch replay' }) };
    };

    it('prefetches the race’s timeline once on hover', async () => {
      const { cached, link } = renderLatest();
      expect(fetchMock).not.toHaveBeenCalled();

      await userEvent.hover(link);
      await waitFor(() => expect(cached()).toBeDefined());
      await userEvent.unhover(link);
      await userEvent.hover(link);

      expect(fetchMock).toHaveBeenCalledOnce();
      expect(fetchMock).toHaveBeenCalledWith('/api/replays/9839');
    });

    it('prefetches on a touch', async () => {
      const { cached, link } = renderLatest();

      fireEvent.pointerDown(link, { pointerType: 'touch' });

      await waitFor(() => expect(cached()).toBeDefined());
      expect(fetchMock).toHaveBeenCalledOnce();
    });

    it('prefetches on keyboard focus', async () => {
      const { cached, link } = renderLatest();

      link.focus();

      await waitFor(() => expect(cached()).toBeDefined());
      expect(fetchMock).toHaveBeenCalledOnce();
    });
  });
});
