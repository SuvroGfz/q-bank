import { useState, useEffect, useRef } from 'react';

type AsyncState<T> = {
  data: T | null;
  loading: boolean;
  error: string | null;
};

/**
 * Module-level cache: stale-while-revalidate.
 * On first load → loading: true, fetch, cache result.
 * On revisit with same key → return cached data instantly (loading: false),
 * refetch in background, update silently if data changed.
 */
const cache = new Map<string, unknown>();

/**
 * Generic hook that runs an async fetch function and returns { data, loading, error }.
 * Re-fetches when `deps` change.
 *
 * @param cacheKey  Unique string key for caching. Pass `null` to disable caching.
 */
export function useAsync<T>(
  fetchFn: () => Promise<T>,
  deps: unknown[] = [],
  cacheKey: string | null = null
): AsyncState<T> {
  const cached = cacheKey ? (cache.get(cacheKey) as T | undefined) : undefined;

  const [state, setState] = useState<AsyncState<T>>({
    data: cached ?? null,
    loading: cached === undefined, // skip loading if we have a cached value
    error: null,
  });

  // Track latest cacheKey to avoid stale background updates
  const keyRef = useRef(cacheKey);
  keyRef.current = cacheKey;

  useEffect(() => {
    let cancelled = false;

    // If we have cached data, don't set loading — show cached data immediately
    const hasCached = cacheKey ? cache.has(cacheKey) : false;
    if (!hasCached) {
      setState((prev) => ({ ...prev, loading: true, error: null }));
    }

    fetchFn()
      .then((data) => {
        if (cancelled) return;
        // Update cache
        if (cacheKey) {
          cache.set(cacheKey, data);
        }
        setState({ data, loading: false, error: null });
      })
      .catch((err) => {
        if (cancelled) return;
        // On error, keep showing cached data if available
        const stale = cacheKey ? (cache.get(cacheKey) as T | undefined) : undefined;
        setState({
          data: stale ?? null,
          loading: false,
          error: err instanceof Error ? err.message : 'Unknown error',
        });
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return state;
}

/**
 * Invalidate a specific cache entry (e.g. after a mutation).
 */
export function invalidateCache(key: string): void {
  cache.delete(key);
}

/**
 * Clear the entire cache.
 */
export function clearCache(): void {
  cache.clear();
}
