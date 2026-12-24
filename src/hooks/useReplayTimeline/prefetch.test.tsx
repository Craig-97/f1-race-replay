import { focusManager, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import { getQueryClient } from '~/lib/queryClient';
import { prefetchReplayTimeline } from '~/lib/replay/prefetch';
import { useReplayTimeline } from './useReplayTimeline';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

const Phase = () => <p>{useReplayTimeline(42).phase}</p>;

describe('a replay link’s prefetch', () => {
  beforeEach(() => vi.useFakeTimers());

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    focusManager.setFocused(undefined);
    getQueryClient().clear();
  });

  it('carries on when a retry fell due in a hidden tab before the player opened', async () => {
    let built = false;
    vi.stubGlobal('fetch', async () =>
      built ? Response.json(sampleTimeline) : new Response('', { status: 500 })
    );
    prefetchReplayTimeline(42);
    await vi.advanceTimersByTimeAsync(10);
    focusManager.setFocused(false);
    // The retry comes after 30 s
    await vi.advanceTimersByTimeAsync(31_000);
    built = true;
    focusManager.setFocused(true);

    render(
      <QueryClientProvider client={getQueryClient()}>
        <Phase />
      </QueryClientProvider>
    );
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(screen.getByText('ready')).toBeInTheDocument();
  });
});
