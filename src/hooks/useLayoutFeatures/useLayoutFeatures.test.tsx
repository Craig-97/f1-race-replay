import { renderHook } from '@testing-library/react';
import { FeatureBundle } from 'motion/react';

/* A stand-in for domMax, from a chunk that loads when the test says so */
const FEATURES = { renderer: () => null } as unknown as FeatureBundle;

let finishLoading: () => void;

/* A fresh module each test (it keeps what it loaded), with ./features held until finishLoading */
const loadHook = async () => {
  vi.resetModules();
  const chunk = new Promise<{ domMax: FeatureBundle }>(resolve => {
    finishLoading = () => resolve({ domMax: FEATURES });
  });
  vi.doMock('./features', () => chunk);
  return (await import('./useLayoutFeatures')).useLayoutFeatures;
};

type Loader = () => Promise<FeatureBundle>;

describe('useLayoutFeatures', () => {
  afterEach(() => {
    vi.doUnmock('./features');
  });

  it('loads the layout features on demand, then hands them over at once to later mounts', async () => {
    const useLayoutFeatures = await loadHook();

    const first = renderHook(() => useLayoutFeatures()).result.current;
    expect(first).toBeTypeOf('function');
    const loading = (first as Loader)();
    finishLoading();
    await expect(loading).resolves.toBe(FEATURES);

    expect(renderHook(() => useLayoutFeatures()).result.current).toBe(FEATURES);
  });

  it('keeps giving a mount the loader it first had, after the features load', async () => {
    const useLayoutFeatures = await loadHook();
    const { result, rerender } = renderHook(() => useLayoutFeatures());
    const loader = result.current;
    expect(loader).toBeTypeOf('function');

    finishLoading();
    await (loader as Loader)();
    rerender();

    expect(result.current).toBe(loader);
  });
});
