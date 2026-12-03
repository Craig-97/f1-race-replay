// @vitest-environment node

const loadCopy = async () => {
  vi.resetModules();
  return (await import('./client')).openf1Fetch;
};

describe('the app’s OpenF1 throttle', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('is shared by separately bundled copies of the client', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => new Response('[]'));
    vi.stubGlobal('fetch', fetchMock);
    const first = await loadCopy();
    const second = await loadCopy();
    expect(second).not.toBe(first);

    const requests = Array.from({ length: 30 }, () => first('position', { session_key: 1 }));
    requests.push(second('position', { session_key: 1 }));

    await vi.advanceTimersByTimeAsync(59_000);
    expect(fetchMock).toHaveBeenCalledTimes(30);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(fetchMock).toHaveBeenCalledTimes(31);
    await Promise.all(requests);
  });
});
