import { useState, useEffect, useRef, useCallback } from 'react';

type AsyncState<T> = {
  data: T | null;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  refetch: () => Promise<void>;
};

interface CachedEntry<T> {
  value: T;
  fetchedAt: number;
}

export interface AsyncFetchOptions {
  refresh?: boolean;
}

const SESSION_CACHE_PREFIX = 'qbank_async_cache:';
const MAX_CACHE_ENTRIES = 100;

/**
 * User-scoped in-memory LRU cache with optional sessionStorage persistence.
 * - Switching users automatically clears all cached entries to prevent cross-account leaks.
 * - If `staleTimeMs` is 0 (default): returns cached data immediately and revalidates in background.
 * - If `staleTimeMs > 0` (e.g. 30 min for Dashboard): skips background refetch while fresh,
 *   unless `refetch()` is called explicitly (e.g. via the Refresh button) or cache is evicted.
 */
const cache = new Map<string, CachedEntry<unknown>>();
let activeCacheUserId: string | null = null;

function scopedKey(key: string): string {
  return `${activeCacheUserId || 'anon'}::${key}`;
}

export function setCacheUserId(userId: string | null): void {
  if (activeCacheUserId !== userId) {
    clearCache();
    activeCacheUserId = userId;
  }
}

function readCache<T>(key: string | null, persistSession: boolean): CachedEntry<T> | undefined {
  if (!key) return undefined;
  const sKey = scopedKey(key);
  const mem = cache.get(sKey) as CachedEntry<T> | undefined;
  if (mem) {
    // Refresh LRU position
    cache.delete(sKey);
    cache.set(sKey, mem);
    return mem;
  }

  if (persistSession && typeof sessionStorage !== 'undefined') {
    try {
      const raw = sessionStorage.getItem(SESSION_CACHE_PREFIX + sKey);
      if (raw) {
        const parsed = JSON.parse(raw) as CachedEntry<T>;
        cache.set(sKey, parsed);
        return parsed;
      }
    } catch {
      // ignore storage errors
    }
  }
  return undefined;
}

function writeCache<T>(key: string | null, value: T, persistSession: boolean): void {
  if (!key) return;
  const sKey = scopedKey(key);
  if (cache.has(sKey)) {
    cache.delete(sKey);
  }
  while (cache.size >= MAX_CACHE_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cache.delete(oldest);
    if (typeof sessionStorage !== 'undefined') {
      try {
        sessionStorage.removeItem(SESSION_CACHE_PREFIX + oldest);
      } catch {
        // ignore
      }
    }
  }
  const entry: CachedEntry<T> = { value, fetchedAt: Date.now() };
  cache.set(sKey, entry);
  if (persistSession && typeof sessionStorage !== 'undefined') {
    try {
      sessionStorage.setItem(SESSION_CACHE_PREFIX + sKey, JSON.stringify(entry));
    } catch {
      // ignore quota errors
    }
  }
}

/**
 * Generic hook that runs an async fetch function and returns { data, loading, refreshing, error, refetch }.
 * Re-fetches when `deps` change or when `refetch()` is called explicitly.
 *
 * @param cacheKey     Unique string key for caching. Pass `null` to disable caching.
 * @param staleTimeMs  Optional duration (ms) during which cached data is considered fresh
 *                     and background refetch is skipped (e.g. 30 * 60 * 1000 for 30 min).
 */
export function useAsync<T>(
  fetchFn: (opts?: AsyncFetchOptions) => Promise<T>,
  deps: unknown[] = [],
  cacheKey: string | null = null,
  staleTimeMs = 0
): AsyncState<T> {
  const persistSession = staleTimeMs > 0;
  const initialEntry = readCache<T>(cacheKey, persistSession);

  const [data, setData] = useState<T | null>(initialEntry ? initialEntry.value : null);
  const [loading, setLoading] = useState<boolean>(initialEntry === undefined);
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

  const runFetch = useCallback(
    async (isManualRefresh: boolean) => {
      const currentKey = keyRef.current;
      if (isManualRefresh) {
        if (currentKey) invalidateCache(currentKey);
        setRefreshing(true);
        setError(null);
      } else {
        const existing = readCache<T>(currentKey, persistSession);
        if (existing) {
          setData(existing.value);
          setLoading(false);
          setError(null);
          if (staleTimeMs > 0 && Date.now() - existing.fetchedAt < staleTimeMs) {
            return;
          }
        } else {
          setLoading(true);
          setError(null);
        }
      }

      try {
        const next = await fetchRef.current({ refresh: isManualRefresh });
        if (!mountedRef.current) return;
        writeCache(currentKey, next, persistSession);
        setData(next);
        setError(null);
      } catch (err) {
        if (!mountedRef.current) return;
        const stale = readCache<T>(currentKey, persistSession);
        if (stale) setData(stale.value);
        setError(err instanceof Error ? err.message : 'Unknown error');
      } finally {
        if (mountedRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [persistSession, staleTimeMs]
  );

  useEffect(() => {
    let active = true;
    if (active) {
      void runFetch(false);
    }
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  const refetch = useCallback(() => runFetch(true), [runFetch]);

  return { data, loading, refreshing, error, refetch };
}

/**
 * Invalidate a specific cache entry (e.g. after a mutation or explicit refresh).
 */
export function invalidateCache(key: string): void {
  const sKey = scopedKey(key);
  cache.delete(sKey);
  if (typeof sessionStorage !== 'undefined') {
    try {
      sessionStorage.removeItem(SESSION_CACHE_PREFIX + sKey);
    } catch {
      // ignore
    }
  }
}

/**
 * Invalidate all cache entries whose logical key starts with `prefix`.
 */
export function invalidateCachePrefix(prefix: string): void {
  const fullPrefix = scopedKey(prefix);
  for (const key of Array.from(cache.keys())) {
    if (key.startsWith(fullPrefix)) {
      cache.delete(key);
    }
  }
  if (typeof sessionStorage !== 'undefined') {
    try {
      const storagePrefix = SESSION_CACHE_PREFIX + fullPrefix;
      const toRemove: string[] = [];
      for (let i = 0; i < sessionStorage.length; i++) {
        const k = sessionStorage.key(i);
        if (k && k.startsWith(storagePrefix)) {
          toRemove.push(k);
        }
      }
      for (const k of toRemove) {
        sessionStorage.removeItem(k);
      }
    } catch {
      // ignore
    }
  }
}

/**
 * Clear the entire client cache (memory + sessionStorage).
 */
export function clearCache(): void {
  cache.clear();
  if (typeof sessionStorage !== 'undefined') {
    try {
      const toRemove: string[] = [];
      for (let i = 0; i < sessionStorage.length; i++) {
        const k = sessionStorage.key(i);
        if (k && k.startsWith(SESSION_CACHE_PREFIX)) {
          toRemove.push(k);
        }
      }
      for (const k of toRemove) {
        sessionStorage.removeItem(k);
      }
    } catch {
      // ignore
    }
  }
}
