/*
 * A stand-in for `'use cache'`, which does nothing under Vitest: each exported function of a
 * module answers from memory for arguments it has seen (compared as JSON, as Next keys an entry
 * on its serialized arguments). For tests that count what a cold cache costs:
 * `vi.mock('./raceResult', async importOriginal =>
 *   (await import('~/test/memoize')).memoizeExports(await importOriginal<object>()))`.
 * A failed call isn't kept, as Next keeps no entry for a fill that throws.
 */
const caches = new Set<Map<string, Promise<unknown>>>();

const memoize = <A extends unknown[], R>(fn: (...args: A) => Promise<R>) => {
  const cache = new Map<string, Promise<R>>();
  caches.add(cache as Map<string, Promise<unknown>>);
  return (...args: A) => {
    const key = JSON.stringify(args);
    const kept = cache.get(key);
    if (kept) return kept;
    const result = fn(...args);
    cache.set(key, result);
    result.catch(() => cache.delete(key));
    return result;
  };
};

export const memoizeExports = <M extends object>(module: M): M =>
  Object.fromEntries(
    Object.entries(module).map(([name, value]) => [
      name,
      typeof value === 'function'
        ? memoize(value as (...args: unknown[]) => Promise<unknown>)
        : value
    ])
  ) as M;

/* Empties every memoized module, for a cold cache in each test */
export const clearMemoized = () => caches.forEach(cache => cache.clear());
