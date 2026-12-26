import { useState, useEffect, useCallback, useRef } from 'react';

interface AsyncState<T> {
  data: T | null;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

const cache = new Map<string, unknown>();

/**
 * Fetches data directly from Supabase with lightweight in-memory caching
 * and pull-to-refresh support. Persistent offline caching is deferred.
 */
export function useAsync<T>(
  fetchFn: () => Promise<T>,
  deps: unknown[] = [],
  cacheKey: string | null = null
): AsyncState<T> {
  const cached = cacheKey ? (cache.get(cacheKey) as T | undefined) : undefined;

  const [data, setData] = useState<T | null>(cached ?? null);
  const [loading, setLoading] = useState<boolean>(cached === undefined);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const fetchRef = useRef(fetchFn);
  fetchRef.current = fetchFn;

  const execute = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) {
        setRefreshing(true);
      } else if (!cacheKey || !cache.has(cacheKey)) {
        setLoading(true);
      }
      setError(null);

      try {
        const result = await fetchRef.current();
        if (cacheKey) {
          cache.set(cacheKey, result);
        }
        setData(result);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load data');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [cacheKey]
  );

  useEffect(() => {
    let active = true;
    const run = async () => {
      if (!active) return;
      await execute(false);
    };
    run();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  const refetch = useCallback(() => execute(true), [execute]);

  return { data, loading, refreshing, error, refetch };
}

export function clearMobileCache(): void {
  cache.clear();
}
