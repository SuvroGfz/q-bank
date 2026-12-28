import { useState, useEffect, useCallback, useRef } from 'react';

interface CacheEntry<T> {
  value: T;
  fetchedAt: number;
}

interface AsyncState<T> {
  data: T | null;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

const MAX_CACHE_ENTRIES = 80;
const DEFAULT_MAX_AGE_MS = 10 * 60 * 1000; // 10 min eviction TTL

const cache = new Map<string, CacheEntry<unknown>>();
let activeCacheUserId: string | null = null;

function scopedKey(key: string): string {
  return `${activeCacheUserId || 'anon'}::${key}`;
}

export function setMobileCacheUserId(userId: string | null): void {
  if (activeCacheUserId !== userId) {
    cache.clear();
    activeCacheUserId = userId;
  }
}

function readEntry<T>(key: string | null, maxAgeMs: number): CacheEntry<T> | undefined {
  if (!key) return undefined;
  const sKey = scopedKey(key);
  const entry = cache.get(sKey) as CacheEntry<T> | undefined;
  if (!entry) return undefined;
  if (Date.now() - entry.fetchedAt > maxAgeMs) {
    cache.delete(sKey);
    return undefined;
  }
  // Refresh LRU recency
  cache.delete(sKey);
  cache.set(sKey, entry);
  return entry;
}

function writeEntry<T>(key: string | null, value: T): void {
  if (!key) return;
  const sKey = scopedKey(key);
  if (cache.has(sKey)) cache.delete(sKey);
  while (cache.size >= MAX_CACHE_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cache.delete(oldest);
  }
  cache.set(sKey, { value, fetchedAt: Date.now() });
}

/**
 * Fetches data from Supabase with user-scoped bounded LRU caching,
 * TTL eviction, and explicit pull-to-refresh / button refresh support.
 */
export function useAsync<T>(
  fetchFn: () => Promise<T>,
  deps: unknown[] = [],
  cacheKey: string | null = null,
  maxAgeMs = DEFAULT_MAX_AGE_MS
): AsyncState<T> {
  const initial = readEntry<T>(cacheKey, maxAgeMs);

  const [data, setData] = useState<T | null>(initial ? initial.value : null);
  const [loading, setLoading] = useState<boolean>(initial === undefined);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const fetchRef = useRef(fetchFn);
  fetchRef.current = fetchFn;
  const keyRef = useRef(cacheKey);
  keyRef.current = cacheKey;
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const execute = useCallback(
    async (isRefresh = false) => {
      const currentKey = keyRef.current;
      if (isRefresh) {
        if (currentKey) invalidateMobileCache(currentKey);
        setRefreshing(true);
      } else {
        const existing = readEntry<T>(currentKey, maxAgeMs);
        if (existing) {
          setData(existing.value);
          setLoading(false);
        } else {
          setLoading(true);
        }
      }
      setError(null);

      try {
        const result = await fetchRef.current();
        if (!mountedRef.current) return;
        writeEntry(currentKey, result);
        setData(result);
      } catch (err) {
        if (!mountedRef.current) return;
        setError(err instanceof Error ? err.message : 'Failed to load data');
      } finally {
        if (mountedRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [maxAgeMs]
  );

  useEffect(() => {
    let active = true;
    if (active) {
      void execute(false);
    }
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  const refetch = useCallback(() => execute(true), [execute]);

  return { data, loading, refreshing, error, refetch };
}

export function invalidateMobileCache(key: string): void {
  cache.delete(scopedKey(key));
}

export function invalidateMobileCachePrefix(prefix: string): void {
  const fullPrefix = scopedKey(prefix);
  for (const key of Array.from(cache.keys())) {
    if (key.startsWith(fullPrefix)) {
      cache.delete(key);
    }
  }
}

export function clearMobileCache(): void {
  cache.clear();
}
