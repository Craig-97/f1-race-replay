import { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { useReplayTimeline } from './useReplayTimeline';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const fetchMock = vi.fn<typeof fetch>();

describe('useReplayTimeline', () => {
  let client: QueryClient;
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const flush = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
    client = new QueryClient();
  });

  afterEach(() => {
    client.clear();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('is loading, then ready with the decoded timeline', async () => {
    fetchMock.mockImplementation(async () => json(sampleTimeline));
    const { result } = renderHook(() => useReplayTimeline(42), { wrapper });

    expect(result.current).toMatchObject({ phase: 'loading', timeline: undefined });
    await flush();

    expect(result.current.phase).toBe('ready');
    expect(result.current.timeline?.leaderLaps).toEqual([10, 40, 70]);
  });

  it('shares one request and one decoded timeline between players', async () => {
    fetchMock.mockImplementation(async () => json(sampleTimeline));
    const first = renderHook(() => useReplayTimeline(42), { wrapper });
    const second = renderHook(() => useReplayTimeline(42), { wrapper });

    await flush();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(first.result.current.timeline).toBe(second.result.current.timeline);
  });

  it('shows it is retrying a failed build, then gives up', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 500 }));
    const { result } = renderHook(() => useReplayTimeline(42), { wrapper });

    await flush();
    expect(result.current).toMatchObject({ phase: 'retrying', errorKind: 'building' });

    await flush(20_000 + 40_000 + 60_000);
    // Lets the last response settle
    await flush(10);
    expect(result.current).toMatchObject({ phase: 'error', errorKind: 'building' });
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('fails straight away for a race that cannot be replayed', async () => {
    fetchMock.mockImplementation(async () => json({ error: 'not finished' }, 409));
    const { result } = renderHook(() => useReplayTimeline(42), { wrapper });

    await flush();

    expect(result.current).toMatchObject({ phase: 'error', errorKind: 'not-replayable' });
  });

  it('loads again on refetch (Try again)', async () => {
    fetchMock.mockResolvedValueOnce(json({ error: 'gone' }, 404));
    const { result } = renderHook(() => useReplayTimeline(42), { wrapper });
    await flush();
    expect(result.current.phase).toBe('error');

    fetchMock.mockImplementation(async () => json(sampleTimeline));
    await act(async () => {
      void result.current.refetch();
    });
    await flush();

    expect(result.current.phase).toBe('ready');
    expect(result.current.errorKind).toBeUndefined();
  });
});
