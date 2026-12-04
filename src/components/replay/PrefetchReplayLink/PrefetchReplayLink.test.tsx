import { ComponentProps } from 'react';
import { preload } from 'react-dom';
import { QueryClient } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { replayTimelineQuery } from '~/lib/replay/query';
import { PrefetchReplayLink } from './PrefetchReplayLink';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';
import { withQueryClient } from '~/test/queryClient';

// The route prefetch is Next's own; only what the link asks of it matters here
vi.mock('next/link', () => ({
  default: ({ prefetch, ...props }: ComponentProps<'a'> & { prefetch?: boolean }) => (
    <a {...props} data-prefetch={String(prefetch)} />
  )
}));

vi.mock('react-dom', async importOriginal => ({
  ...(await importOriginal<object>()),
  preload: vi.fn()
}));

const fetchMock = vi.fn<typeof fetch>();

const renderLink = ({ deferRoute }: { deferRoute?: boolean } = {}) => {
  const client = new QueryClient();
  render(
    <PrefetchReplayLink sessionKey={42} href="/races/2025/abu-dhabi/replay" deferRoute={deferRoute}>
      Watch replay
    </PrefetchReplayLink>,
    { wrapper: withQueryClient(client) }
  );
  return { client, link: screen.getByRole('link', { name: 'Watch replay' }) };
};

const cached = (client: QueryClient) => client.getQueryData(replayTimelineQuery(42).queryKey);

describe('PrefetchReplayLink', () => {
  beforeEach(() => {
    vi.mocked(preload).mockClear();
    fetchMock.mockReset();
    // A fresh Response per call: a body can only be read once
    fetchMock.mockImplementation(async () => Response.json(sampleTimeline));
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('fetches nothing until the visitor shows intent', () => {
    renderLink();

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('prefetches the timeline into the cache on hover, once', async () => {
    const { client, link } = renderLink();
    const user = userEvent.setup();

    await user.hover(link);
    await waitFor(() => expect(cached(client)).toBeDefined());
    await user.unhover(link);
    await user.hover(link);
    link.focus();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith('/api/replays/42');
    // The replay page's own preload, made first, so the browser downloads the timeline once
    expect(preload).toHaveBeenCalledOnce();
    expect(preload).toHaveBeenCalledWith('/api/replays/42', {
      as: 'fetch',
      crossOrigin: 'anonymous'
    });
    expect(cached(client)?.sessionKey).toBe(42);
  });

  it('prefetches on a touch, which has no hover', async () => {
    const { client, link } = renderLink();

    fireEvent.pointerDown(link, { pointerType: 'touch' });

    await waitFor(() => expect(cached(client)).toBeDefined());
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('prefetches on keyboard focus', async () => {
    const { client } = renderLink();

    await userEvent.tab();

    await waitFor(() => expect(cached(client)).toBeDefined());
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('leaves the route prefetch at Next’s default', () => {
    const { link } = renderLink();

    expect(link).toHaveAttribute('data-prefetch', 'undefined');
  });

  it('can hold the route prefetch back until the visitor shows intent', async () => {
    const { link } = renderLink({ deferRoute: true });
    expect(link).toHaveAttribute('data-prefetch', 'false');

    await userEvent.hover(link);

    expect(link).toHaveAttribute('data-prefetch', 'undefined');
  });

  it('leaves a timeline already in the cache alone', async () => {
    const { client, link } = renderLink();
    await client.prefetchQuery(replayTimelineQuery(42));
    fetchMock.mockClear();

    await userEvent.hover(link);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(preload).not.toHaveBeenCalled();
  });
});
